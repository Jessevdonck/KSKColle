import Router from '@koa/router';
import * as userService from '../service/userService';
import * as passwordGenerationService from '../service/passwordGenerationService';
import type { User, GetUserByIdResponse, UpdateUserResponse, UpdateUserRequest, GetUserRequest, GetAllUserResponse, PublicUser, PublicListUser, GetAllPublicUserResponse, GetUserByNaamResponse, LoginResponse, RegisterUserRequest, UpdatePasswordRequest, UpdatePasswordResponse } from '../types/user';

// Type for public user information (without sensitive data)
type PublicUserInfo = {
  user_id: number;
  voornaam: string;
  achternaam: string;
  schaakrating_elo: number;
  rating_difference?: number | null | undefined;
  max_rating?: number | null | undefined;
  fide_id?: number | null | undefined;
  lid_sinds: Date;
  avatar_url?: string | null | undefined;
  roles: any;
};
import type { ChessAppContext, ChessAppState, KoaContext } from '../types/koa';
import type { IdParams } from '../types/common';
import Joi from 'joi';
import validate from '../core/validation';
import { requireAuthentication, makeRequireRole, authDelay } from '../core/auth';
import { generateJWT } from '../core/jwt';
import { prisma } from '../service/data';
import type { Next } from 'koa';
import {
  shortLivedCacheGet,
  shortLivedCacheSet,
  SHORT_CACHE_KEY_PREFIX,
  SHORT_CACHE_TTL_MS,
  invalidatePublicUsersCache,
} from '../core/shortLivedCache';

/**
 * @api {get} /users Get all users
 * @apiName GetAllUsers
 * @apiGroup User
 * @apiPermission admin
 * 
 * @apiSuccess {Object[]} items List of all users.
 * @apiError (400) BadRequest Invalid data provided.
 * @apiError (401) Unauthorized You need to be authenticated to access this resource.
 * @apiError (403) Forbidden You don't have access to this resource.
 * @apiError (404) NotFound The requested resource could not be found.
 */
const getAllUsers = async (ctx: KoaContext<GetAllUserResponse>): Promise<User[]> => {
  const users =  await userService.getAllUsers();
  ctx.body = {
    items: users,
  };

  return users;
};
getAllUsers.validationScheme = null;

/**
 * @api {get} /users/paginated Get paginated users
 * @apiName GetPaginatedUsers
 * @apiGroup User
 * @apiPermission admin
 * 
 * @apiParam {Number} [page=1] Page number
 * @apiParam {Number} [limit=50] Number of users per page
 * 
 * @apiSuccess {Object[]} items List of users for current page.
 * @apiSuccess {Number} total Total number of users
 * @apiSuccess {Number} totalPages Total number of pages
 * @apiSuccess {Number} currentPage Current page number
 * @apiError (400) BadRequest Invalid data provided.
 * @apiError (401) Unauthorized You need to be authenticated to access this resource.
 * @apiError (403) Forbidden You don't have access to this resource.
 */
const getPaginatedUsers = async (ctx: KoaContext): Promise<void> => {
  const page = parseInt(ctx.query.page as string) || 1;
  const limit = Math.min(parseInt(ctx.query.limit as string) || 50, 100); // Max 100 per page
  
  const { users, total, totalPages } = await userService.getUsersPaginated(page, limit);
  
  ctx.body = {
    items: users,
    total,
    totalPages,
    currentPage: page,
    limit
  };
};
getPaginatedUsers.validationScheme = {
  query: {
    page: Joi.number().integer().min(1).optional(),
    limit: Joi.number().integer().min(1).max(100).optional(),
  }
};

/**
 * @api {get} /users/publicUsers Get all public users
 * @apiName GetAllPublicUsers
 * @apiGroup User
 * 
 * @apiSuccess {Object[]} items List of all public users.
 * @apiError (400) BadRequest Invalid data provided.
 * @apiError (404) NotFound The requested resource could not be found.
 */
const getAllPublicUsers = async (ctx: KoaContext<GetAllPublicUserResponse>): Promise<PublicListUser[]> => {
  const cached = shortLivedCacheGet<GetAllPublicUserResponse>(SHORT_CACHE_KEY_PREFIX.publicUsers);
  if (cached) {
    ctx.body = cached;
    return cached.items as PublicUser[];
  }

  const users = await userService.getAllPublicUsers();
  const mappedUsers = users.map((user: any) => ({
    ...user,
    schaakrating_difference: user.rating_difference,
  }));
  const body = { items: mappedUsers };
  shortLivedCacheSet(SHORT_CACHE_KEY_PREFIX.publicUsers, body, SHORT_CACHE_TTL_MS.publicUsers);
  ctx.body = body;
  return users;
}
getAllPublicUsers.validationScheme = null;

/**
 * @api {get} /users/publicYouth Get all public youth members (is_youth) with club rating
 * @apiName GetPublicYouthUsers
 * @apiGroup User
 */
const getPublicYouthUsers = async (ctx: KoaContext<GetAllPublicUserResponse>): Promise<PublicListUser[]> => {
  const cached = shortLivedCacheGet<GetAllPublicUserResponse>(SHORT_CACHE_KEY_PREFIX.publicYouth);
  if (cached) {
    ctx.body = cached;
    return cached.items as PublicUser[];
  }

  const users = await userService.getPublicYouthUsers();
  const mappedUsers = users.map((user: any) => ({
    ...user,
    schaakrating_difference: user.rating_difference,
  }));
  const body = { items: mappedUsers };
  shortLivedCacheSet(SHORT_CACHE_KEY_PREFIX.publicYouth, body, SHORT_CACHE_TTL_MS.publicUsers);
  ctx.body = body;
  return users;
};
getPublicYouthUsers.validationScheme = null;

/**
 * @api {get} /users/profile-names Namen van alle spelers met een profielpagina
 * @apiName GetProfileNames
 * @apiGroup User
 * @apiDescription Enkel voor- en achternaam, zodat de frontend namen kan linken naar /profile/...
 * Profielpagina's zelf zijn al publiek via /users/by-name/public.
 *
 * @apiSuccess {Object[]} items Lijst van { voornaam, achternaam }.
 */
const getProfileNames = async (ctx: KoaContext<{ items: { voornaam: string; achternaam: string }[] }>) => {
  const cached = shortLivedCacheGet<{ items: { voornaam: string; achternaam: string }[] }>(
    SHORT_CACHE_KEY_PREFIX.profileNames,
  );
  if (cached) {
    ctx.body = cached;
    return;
  }
  const body = { items: await userService.getProfileNames() };
  shortLivedCacheSet(SHORT_CACHE_KEY_PREFIX.profileNames, body, SHORT_CACHE_TTL_MS.profileNames);
  ctx.body = body;
};
getProfileNames.validationScheme = null;

/**
 * @api {post} /users Register a new user
 * @apiName RegisterUser
 * @apiGroup User
 * 
 * @apiBody {String} voornaam First name of the user.
 * @apiBody {String} achternaam Last name of the user.
 * @apiBody {Date} [geboortedatum] Birthdate of the user (optional).
 * @apiBody {String} email Email address of the user.
 * @apiBody {String} tel_nummer Phone number of the user.
 * @apiBody {Date} lid_sinds Date when the user became a member.
 * @apiBody {Number} schaakrating_elo Elo rating of the user.
 * @apiBody {Number} fide_id FIDE ID of the user (optional).
 * @apiBody {Number} schaakrating_max Maximum Elo rating of the user (optional).
 * @apiBody {String} password Password of the user.
 * @apiBody {String[]} roles Roles assigned to the user (either 'USER' or 'ADMIN').
 * 
 * @apiSuccess {String} token The token generated after successful registration.
 * @apiError (400) BadRequest Invalid data provided.
 * @apiError (401) Unauthorized You need to be authenticated to access this resource.
 * @apiError (403) Forbidden You don't have access to this resource.
 * @apiError (404) NotFound The requested resource could not be found.
 */
const registerUser = async (
  ctx: KoaContext<LoginResponse, void, RegisterUserRequest>,
) => {
  // Parse dates
  const parsedUserData = {
    ...ctx.request.body,
    geboortedatum: ctx.request.body.geboortedatum ? new Date(ctx.request.body.geboortedatum) : null,
    lid_sinds: ctx.request.body.lid_sinds ? new Date(ctx.request.body.lid_sinds) : new Date(),
  };

  // Gebruik de password generation service voor nieuwe gebruikers
  const userId = await passwordGenerationService.createUserWithGeneratedPassword({
    userData: parsedUserData,
    adminUserId: ctx.state.session?.userId || 0, // Voor nieuwe registraties is er geen admin
  });
  
  // We need the full user object for JWT generation, not just the public user
  const fullUser = await prisma.user.findUnique({ where: { user_id: userId } });
  if (!fullUser) {
    throw new Error('User not found after creation');
  }
  
  const token = await generateJWT(fullUser);

  ctx.status = 200;
  ctx.body = { token };
};
registerUser.validationScheme = {
  body: {
    voornaam: Joi.string(),
    achternaam: Joi.string(),
    geboortedatum: Joi.string().isoDate().allow('', null).optional(),
    email: Joi.string().email(),
    guardian_email: Joi.string().email().allow('', null).optional(),
    guardian_phone: Joi.string().allow('', null).optional(),
    tel_nummer: Joi.string(),
    vast_nummer: Joi.string().allow("").optional(),
    lid_sinds: Joi.date(),
    schaakrating_elo: Joi.number().integer().min(0),
    fide_id: Joi.number().integer().positive().optional(),
    schaakrating_max: Joi.number().integer().min(0).optional(),
    is_youth: Joi.boolean().optional(),
    password: Joi.string(),
    roles: Joi.array().items(Joi.string().valid('user', 'admin', 'bestuurslid', 'author', 'exlid', 'puzzlemaster')).required(),

    adres_straat: Joi.string().required(),
    adres_nummer: Joi.string().required(),
    adres_bus: Joi.string().allow("").optional(),
    adres_postcode: Joi.string().required(),
    adres_gemeente: Joi.string().required(),
    adres_land: Joi.string().required(),
  },
};

/**
 * @api {get} /users/:id Get user by ID
 * @apiName GetUserById
 * @apiGroup User
 * 
 * @apiParam {Number=me} id The ID of the user or 'me' to get the authenticated user's information.
 * 
 * @apiSuccess {Object} user The user object.
 * @apiError (400) BadRequest Invalid ID provided.
 * @apiError (401) Unauthorized You need to be authenticated to access this resource.
 * @apiError (403) Forbidden You are not allowed to view this user's information.
 * @apiError (404) NotFound The requested resource could not be found.
 */
const getUserById = async (
  ctx: KoaContext<GetUserByIdResponse, GetUserRequest>, 
) => {
  let userId: number;
  
  if (ctx.params.id === 'me') {
    if (!ctx.state.session?.userId) {
      return ctx.throw(401, 'You need to be authenticated', { code: 'UNAUTHORIZED' });
    }
    userId = ctx.state.session.userId;
  } else {
    userId = Number(ctx.params.id);
    if (isNaN(userId)) {
      return ctx.throw(400, 'Invalid user ID', { code: 'BAD_REQUEST' });
    }
  }
  
  const user = await userService.getUserById(userId);
  ctx.status = 200;
  ctx.body = user;
};
getUserById.validationScheme = {
  params: {
    id: Joi.alternatives().try(
      Joi.number().integer().positive(),
      Joi.string().valid('me'),
    )
  },
};

/**
 * @api {put} /users/:id Update user information
 * @apiName UpdateUser
 * @apiGroup User
 * 
 * @apiParam {Number} id The ID of the user to update.
 * @apiBody {String} [voornaam] First name of the user.
 * @apiBody {String} [achternaam] Last name of the user.
 * @apiBody {Date} [geboortedatum] Birthdate of the user.
 * @apiBody {String} [email] Email address of the user.
 * @apiBody {String} [tel_nummer] Phone number of the user.
 * @apiBody {Date} [lid_sinds] Date when the user became a member.
 * @apiBody {Number} [schaakrating_elo] Elo rating of the user.
 * @apiBody {Number} [fide_id] FIDE ID of the user (optional).
 * @apiBody {Number} [schaakrating_max] Maximum Elo rating of the user (optional).
 * @apiBody {String} [password] Password of the user.
 * @apiBody {String[]} [roles] Roles assigned to the user (either 'USER' or 'ADMIN').
 * 
 * @apiSuccess {Object} user The updated user object.
 * @apiError (400) BadRequest Invalid data provided.
 * @apiError (401) Unauthorized You need to be authenticated to access this resource.
 * @apiError (403) Forbidden You don't have access to this resource.
 * @apiError (404) NotFound The requested resource could not be found.
 */
const updateUser = async (ctx: KoaContext<UpdateUserResponse, IdParams, UpdateUserRequest>) => {
  const userId = Number(ctx.params.id); 
  const updatedUser = await userService.updateUser(userId, ctx.request.body);
  invalidatePublicUsersCache();
  ctx.body = updatedUser;
};
updateUser.validationScheme = {
  params: {
    id: Joi.number().integer().positive(),
  },
  body: {
    voornaam: Joi.string().optional(),
    achternaam: Joi.string().optional(),
    geboortedatum: Joi.string().isoDate().allow('', null).optional(),
    email: Joi.string().email().allow('').optional(),
    guardian_email: Joi.string().email().allow('', null).optional(),
    guardian_phone: Joi.string().allow('', null).optional(),
    tel_nummer: Joi.string().allow('', null).optional(),
    vast_nummer: Joi.string().allow("", null).optional(),
    lid_sinds: Joi.date().optional(),
    schaakrating_elo: Joi.number().integer().min(0).optional(),
    fide_id: Joi.number().integer().positive().allow(null).optional(),
    schaakrating_max: Joi.number().integer().min(0).allow(null).optional(),
    is_youth: Joi.boolean().optional(),
    jeugd_stap: Joi.number().integer().min(1).max(6).allow(null).optional(),
    overleden: Joi.boolean().optional(),
    overlijdensjaar: Joi.number().integer().min(1900).max(2100).allow(null).optional(),
    password: Joi.string().optional(),
    roles: Joi.array().items(Joi.string().valid('user', 'admin', 'bestuurslid', 'author', 'exlid', 'puzzlemaster')).optional(),

    adres_straat: Joi.string().optional(),
    adres_nummer: Joi.string().optional(),
    adres_bus: Joi.string().allow("").optional(),
    adres_postcode: Joi.string().optional(),
    adres_gemeente: Joi.string().optional(),
    adres_land: Joi.string().optional(),
  },
};

/**
 * @api {put} /users/:id/password Update user password
 * @apiName UpdatePassword
 * @apiGroup User
 * 
 * @apiParam {Number} id The ID of the user to update the password.
 * @apiBody {String} currentPassword Current password of the user.
 * @apiBody {String} newPassword New password for the user.
 * 
 * @apiSuccess {String} message A success message indicating the password was updated.
 * @apiError (400) BadRequest Invalid data provided.
 * @apiError (401) Unauthorized You need to be authenticated to access this resource.
 * @apiError (403) Forbidden You are not allowed to change this user's password.
 * @apiError (404) NotFound The requested resource could not be found.
 */
const updatePassword = async (ctx: KoaContext<UpdatePasswordResponse, IdParams, UpdatePasswordRequest>) => {
  const userId = Number(ctx.params.id);

  const { currentPassword, newPassword } = ctx.request.body;

  await userService.updatePassword(userId, currentPassword, newPassword);
  
  ctx.body = { message: 'Password updated successfully' };
};
updatePassword.validationScheme = {
  params: {
    id: Joi.number().integer().positive(),
  },
  body: {
    currentPassword: Joi.string().required(),
    newPassword: Joi.string().required(),
  },
};

/**
 * @api {get} /users/by-name Get user by first name and last name
 * @apiName GetUserByNaam
 * @apiGroup User
 * @apiPermission authenticated
 * 
 * @apiQuery {String} voornaam First name of the user.
 * @apiQuery {String} achternaam Last name of the user.
 * 
 * @apiSuccess {Object} user User object with matching name.
 * @apiError (400) BadRequest Invalid query parameters provided.
 * @apiError (404) NotFound No user found with the given name.
 * @apiError (500) InternalServerError Server error.
 */
const getUserByNaam = async (ctx: KoaContext<GetUserByNaamResponse>) => {
  const voornaam = decodeURIComponent(ctx.query.voornaam as string);
  const achternaam = decodeURIComponent(ctx.query.achternaam as string);

  if (!voornaam || !achternaam) {
    ctx.status = 400;
    return;
  }

  try {
    const user = await userService.getUserByNaam(voornaam, achternaam);
    if (user) {
      ctx.body = user;
    } else {
      ctx.status = 404;
    }
  } catch (error) {
    console.error('Error in getUserByNaam:', error);
    ctx.status = 500;
  }
};
getUserByNaam.validationScheme = {
  query: {
    voornaam: Joi.string(),
    achternaam: Joi.string(),
  },
};

/**
 * @api {get} /users/by-name/public Get public user by first name and last name
 * @apiName GetPublicUserByNaam
 * @apiGroup User
 * 
 * @apiQuery {String} voornaam First name of the user.
 * @apiQuery {String} achternaam Last name of the user.
 * 
 * @apiSuccess {Object} user Public user object with matching name (no sensitive info).
 * @apiError (400) BadRequest Invalid query parameters provided.
 * @apiError (404) NotFound No user found with the given name.
 * @apiError (500) InternalServerError Server error.
 */
const getPublicUserByNaam = async (ctx: KoaContext<PublicUserInfo>) => {
  const voornaam = decodeURIComponent(ctx.query.voornaam as string);
  const achternaam = decodeURIComponent(ctx.query.achternaam as string);

  if (!voornaam || !achternaam) {
    ctx.status = 400;
    return;
  }

  try {
    const user = await userService.getUserByNaam(voornaam, achternaam);
    if (user) {
      // Return only public information (no sensitive data like email, phone)
      const publicUser = {
        user_id: user.user_id,
        voornaam: user.voornaam,
        achternaam: user.achternaam,
        schaakrating_elo: user.schaakrating_elo,
        rating_difference: user.rating_difference,
        schaakrating_max: user.schaakrating_max,
        max_rating: user.schaakrating_max,
        fide_id: user.fide_id,
        lid_sinds: user.lid_sinds,
        avatar_url: user.avatar_url,
        roles: user.roles,
        jubileum_jaren: user.jubileum_jaren,
        jubileum_dit_jaar: user.jubileum_dit_jaar,
        blitz_rating: user.blitz_rating ?? null,
        blitz_rating_max: user.blitz_rating_max ?? null,
        blitz_rating_difference: user.blitz_rating_difference ?? null,
        is_youth: user.is_youth === true,
        jeugd_stap: user.jeugd_stap ?? null,
        overleden: user.overleden === true,
        overlijdensjaar: user.overlijdensjaar ?? null,
      };
      ctx.body = publicUser;
    } else {
      ctx.status = 404;
    }
  } catch (error) {
    console.error('Error in getPublicUserByNaam:', error);
    ctx.status = 500;
  }
};
getPublicUserByNaam.validationScheme = {
  query: {
    voornaam: Joi.string(),
    achternaam: Joi.string(),
  },
};

/**
 * @api {delete} /users/:id Delete user by ID
 * @apiName DeleteUser
 * @apiGroup User
 * 
 * @apiParam {Number} id The ID of the user to delete.
 * 
 * @apiSuccess (204) NoContent The user was successfully deleted.
 * @apiError (400) BadRequest Invalid ID provided.
 * @apiError (401) Unauthorized You need to be authenticated to access this resource.
 * @apiError (403) Forbidden You don't have access to this resource.
 * @apiError (404) NotFound The requested resource could not be found.
 */
const removeUser = async (ctx: KoaContext<void, IdParams>) => {
  const userId = Number(ctx.params.id);
  await userService.removeUser(userId);
  ctx.status = 204;
};
removeUser.validationScheme = {
  params: {
    id: Joi.number().integer().positive(),
  },
};

/** Laatste seizoen (startjaar) waarvan de ingelogde speler de Wrapped-melding zag */
const getWrappedSeen = async (ctx: KoaContext<{ season: number | null }>) => {
  const rows = await prisma.$queryRaw<Array<{ wrapped_gezien: number | null }>>`
    SELECT wrapped_gezien FROM \`User\` WHERE user_id = ${ctx.state.session.userId}`;
  ctx.body = { season: rows[0]?.wrapped_gezien != null ? Number(rows[0].wrapped_gezien) : null };
};
getWrappedSeen.validationScheme = null;

/** Markeer de Wrapped-melding van een seizoen als gezien (nooit terug naar een ouder seizoen) */
const setWrappedSeen = async (ctx: KoaContext<{ season: number }, unknown, { season: number }>) => {
  const { season } = ctx.request.body;
  await prisma.$executeRaw`
    UPDATE \`User\` SET wrapped_gezien = ${season}
    WHERE user_id = ${ctx.state.session.userId} AND (wrapped_gezien IS NULL OR wrapped_gezien < ${season})`;
  ctx.body = { season };
};
setWrappedSeen.validationScheme = {
  body: {
    season: Joi.number().integer().min(2000).max(2100).required(),
  },
};

const checkUserId = (ctx: KoaContext<unknown, GetUserRequest>, next: Next) => {
  if (!ctx.state.session) {
    return ctx.throw(401, 'You need to be authenticated', { code: 'UNAUTHORIZED' });
  }
  
  const { userId, roles } = ctx.state.session;
  const { id } = ctx.params;

  if (id !== 'me' && id !== userId && !roles.includes('admin')) {
    return ctx.throw(403, "You are not allowed to view this user's information", { code: 'FORBIDDEN' });
  }
  return next();
};

const checkUserIdAdmin = (ctx: KoaContext<unknown, GetUserRequest>, next: Next) => {
  const { roles } = ctx.state.session;

  if (!roles.includes('admin')) {
    return ctx.throw(403, "You are not allowed to view this user's information", { code: 'FORBIDDEN' });
  }
  return next();
};

export default (parent: Router<ChessAppState, ChessAppContext>) => {
  const router = new Router({
    prefix: '/users',
  });

  router.get('/', requireAuthentication, makeRequireRole('admin'), validate(getAllUsers.validationScheme), getAllUsers);
  router.get('/paginated', requireAuthentication, makeRequireRole('admin'), validate(getPaginatedUsers.validationScheme), getPaginatedUsers);
  router.get('/publicUsers', validate(getAllPublicUsers.validationScheme), getAllPublicUsers);
  router.get('/publicYouth', validate(getPublicYouthUsers.validationScheme), getPublicYouthUsers);
  router.get('/profile-names', validate(getProfileNames.validationScheme), getProfileNames);
  router.post('/', requireAuthentication, makeRequireRole('admin'), authDelay, validate(registerUser.validationScheme), registerUser);
  router.get('/by-name', requireAuthentication, validate(getUserByNaam.validationScheme), getUserByNaam);
  router.get('/by-name/public', validate(getPublicUserByNaam.validationScheme), getPublicUserByNaam);
  router.get('/me/wrapped', requireAuthentication, validate(getWrappedSeen.validationScheme), getWrappedSeen);
  router.put('/me/wrapped', requireAuthentication, validate(setWrappedSeen.validationScheme), setWrappedSeen);
  router.get('/:id', requireAuthentication, validate(getUserById.validationScheme), checkUserId, getUserById);
  router.put('/:id', requireAuthentication, makeRequireRole('admin'), validate(updateUser.validationScheme), checkUserIdAdmin, updateUser);
  router.put('/:id/password', requireAuthentication, validate(updatePassword.validationScheme), checkUserId, updatePassword);
  router.delete('/:id', requireAuthentication, makeRequireRole('admin'), validate(removeUser.validationScheme), checkUserIdAdmin, removeUser);

  parent.use(router.routes()).use(router.allowedMethods());
};