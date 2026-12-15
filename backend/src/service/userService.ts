import { countsForElio } from '../core/ratedCompetitions';
import { getCurrentBlitzRatings } from './blitzRatingService';
import type { User as PrismaUser } from "@prisma/client";
import { prisma } from "./data";
import type { User, UserUpdateInput, PublicUser, PublicListUser, RegisterUserRequest } from '../types/user';
import { hashPassword, verifyPassword } from "../core/password";
import ServiceError from "../core/serviceError";
import handleDBError from "./handleDBError";

import jwt from 'jsonwebtoken';
import { getLogger } from "../core/logging";
import { generateJWT, verifyJWT } from "../core/jwt";
import type { SessionInfo } from '../types/auth';
import { isUserMember } from './lidgeldService';
import { jubileumJaren, isJubileumJaar } from './jubileumService';

/** Clubrating > 0 telt als “heeft rating” (ELIO). */

const makeExposedUser = (user: any): PublicUser => {
  const {
    user_id,
    voornaam,
    achternaam,
    schaakrating_elo,
    schaakrating_max,
    fide_id,
    email,
    guardian_email,
    tel_nummer,
    vast_nummer,
    guardian_phone,
    geboortedatum,
    rating_difference,
    lid_sinds,
    roles,
    avatar_url,
    lidgeld_betaald,
    lidgeld_periode_start,
    lidgeld_periode_eind,
    bondslidgeld_betaald,
    bondslidgeld_periode_start,
    bondslidgeld_periode_eind,
    jeugd_stap,
    overleden,
    overlijdensjaar,
  } = user;

  return {
    user_id,
    voornaam,
    achternaam,
    schaakrating_elo,
    fide_id,
    email,
    guardian_email,
    tel_nummer,
    vast_nummer,
    guardian_phone,
    geboortedatum,
    schaakrating_max: schaakrating_max ?? null,
    // Vroegere naam van hetzelfde gegeven (bestond niet in de database en was dus altijd leeg)
    max_rating: schaakrating_max ?? null,
    rating_difference,
    lid_sinds,
    roles: typeof roles === 'string' ? JSON.parse(roles) : roles,
    avatar_url,
    lidgeld_betaald,
    lidgeld_periode_start,
    lidgeld_periode_eind,
    bondslidgeld_betaald,
    bondslidgeld_periode_start,
    bondslidgeld_periode_eind,
    is_youth: user.is_youth === true,
    jeugd_stap: jeugd_stap ?? null,
    overleden: overleden === true,
    overlijdensjaar: overleden === true ? overlijdensjaar ?? null : null,
    // Jubileum (25/50 jaar lid): alleen uitlichten wie op dit moment effectief lid is
    jubileum_jaren: isUserMember(user) ? jubileumJaren(lid_sinds) : null,
    // Viert dit jaar exact 25/50 jaar: voor de uitlichting in de spelerslijst
    jubileum_dit_jaar: isUserMember(user) ? isJubileumJaar(lid_sinds) : false,
  } as PublicUser;
}

export const getAllUsers = async (): Promise<User[]> => {
  try {
    return await prisma.user.findMany();
  } catch (error) {
    throw handleDBError(error);
  }
};

export const getUsersPaginated = async (page: number = 1, limit: number = 50): Promise<{ users: User[], total: number, totalPages: number }> => {
  try {
    const skip = (page - 1) * limit;
    
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        skip,
        take: limit,
        orderBy: { achternaam: 'asc' }
      }),
      prisma.user.count()
    ]);
    
    const totalPages = Math.ceil(total / limit);
    
    return { users, total, totalPages };
  } catch (error) {
    throw handleDBError(error);
  }
};

type HerfstLenteParticipation = {
  user_id: number;
  sevilla_rating_change: number | null;
  tournament_id: number;
  tournament: {
    naam: string;
    class_name: string | null;
    rounds: { ronde_datum: Date }[];
  };
};

/** Herfst- of lentecompetitie (geen blitz, zomer, …). */
const isHerfstOrLenteCompetitie = countsForElio;

/**
 * Verschil = sevilla_rating_change uit de meest recente afgelopen herfst- of lentecompetitie.
 * Geen deelname aan die editie → null ("-"). Blitz/overige toernooien tellen niet mee.
 */
async function getRatingDifferenceFromLatestHerfstOrLente(
  userIds: number[],
  isYouth: boolean,
): Promise<Map<number, number | null>> {
  const result = new Map<number, number | null>();
  for (const id of userIds) result.set(id, null);

  if (userIds.length === 0) return result;

  const participations = await prisma.participation.findMany({
    where: {
      // Enkel afgelopen edities: een lopende competitie heeft nog geen definitief verschil.
      tournament: { rating_enabled: true, is_youth: isYouth, finished: true },
    },
    select: {
      user_id: true,
      sevilla_rating_change: true,
      tournament_id: true,
      tournament: {
        select: {
          naam: true,
          class_name: true,
          rounds: {
            orderBy: { ronde_datum: "desc" },
            take: 1,
            select: { ronde_datum: true },
          },
        },
      },
    },
  });

  const herfstLente = participations.filter((p) =>
    isHerfstOrLenteCompetitie(p.tournament.naam, p.tournament.class_name),
  );

  if (herfstLente.length === 0) return result;

  let latestRoundDate: Date | null = null;
  let latestEditionNaam: string | null = null;

  for (const p of herfstLente as HerfstLenteParticipation[]) {
    const roundDate = p.tournament.rounds[0]?.ronde_datum;
    if (!roundDate) continue;
    if (!latestRoundDate || roundDate > latestRoundDate) {
      latestRoundDate = roundDate;
      latestEditionNaam = p.tournament.naam;
    }
  }

  if (!latestEditionNaam) return result;

  const editionTournamentIds = new Set(
    herfstLente
      .filter((p) => p.tournament.naam === latestEditionNaam)
      .map((p) => p.tournament_id),
  );

  for (const userId of userIds) {
    const inEdition = herfstLente.filter(
      (p) => p.user_id === userId && editionTournamentIds.has(p.tournament_id),
    );
    if (inEdition.length === 0) continue;

    const withRating = inEdition.filter((p) => p.sevilla_rating_change != null);
    if (withRating.length === 0) continue;

    const totalChange = withRating.reduce(
      (sum, p) => sum + (p.sevilla_rating_change ?? 0),
      0,
    );
    result.set(userId, totalChange);
  }

  return result;
}

/** Zelfde rating-/verschil-logica als voor de openbare spelerslijst, voor een gegeven user-lijst. */
const mapUsersToPublicUsersWithRating = async (
  users: PrismaUser[],
  isYouth: boolean,
): Promise<PublicListUser[]> => {
  const userIds = users.map((u) => u.user_id);
  const ratingDifferenceByUser =
    await getRatingDifferenceFromLatestHerfstOrLente(userIds, isYouth);

  const usersWithLastRatingUpdate = users.map((user) => ({
    user,
    ratingDifference: ratingDifferenceByUser.get(user.user_id) ?? null,
  }));

  return usersWithLastRatingUpdate.map(({ user, ratingDifference }) => {
    // Publieke lijst (zonder login): geen contactgegevens of geboortedatum meesturen
    const {
      email: _email,
      guardian_email: _guardianEmail,
      tel_nummer: _tel,
      vast_nummer: _vast,
      guardian_phone: _guardianPhone,
      geboortedatum: _geboortedatum,
      ...exposed
    } = makeExposedUser({
      ...user,
      rating_difference: ratingDifference,
    });
    return {
      ...exposed,
      membership_valid: isUserMember(user),
      is_youth: user.is_youth === true,
    };
  });
};

/** Voegt de huidige aparte blitzrating toe (null als iemand nog geen blitz speelde). */
async function withBlitzRatings<T extends { user_id: number }>(
  users: T[],
): Promise<Array<T & { blitz_rating: number | null; blitz_rating_max: number | null; blitz_rating_difference: number | null }>> {
  const blitz = await getCurrentBlitzRatings(users.map((u) => u.user_id));
  return users.map((u) => ({
    ...u,
    blitz_rating: blitz.get(u.user_id)?.rating ?? null,
    blitz_rating_max: blitz.get(u.user_id)?.max ?? null,
    blitz_rating_difference: blitz.get(u.user_id)?.change ?? null,
  }));
}

export const getAllPublicUsers = async (): Promise<PublicListUser[]> => {
  try {
    const users = await prisma.user.findMany({
      where: {
        OR: [
          { NOT: { is_youth: true } },
          // Jeugdspelers die ook (geldig) volwassen clublidgeld betalen spelen bij
          // beide mee en staan dus ook in de spelerslijst van de volwassenen.
          {
            is_youth: true,
            lidgeld_betaald: true,
            lidgeld_periode_eind: { gt: new Date() },
          },
        ],
      },
    });
    const mapped = await mapUsersToPublicUsersWithRating(users, false);
    // Iedereen: de frontend toont standaard enkel actieve leden ("Alle spelers" toont de rest)
    return withBlitzRatings(mapped);
  } catch (error) {
    throw handleDBError(error);
  }
};

/** Voor- en achternaam van iedereen met een profielpagina (/profile/voornaam_achternaam). */
export const getProfileNames = async (): Promise<{ voornaam: string; achternaam: string }[]> => {
  try {
    return await prisma.user.findMany({
      select: { voornaam: true, achternaam: true },
      orderBy: [{ achternaam: 'asc' }, { voornaam: 'asc' }],
    });
  } catch (error) {
    throw handleDBError(error);
  }
};

/** Jeugdleden met clubrating (publiek, zelfde velden als publicUsers). */
export const getPublicYouthUsers = async (): Promise<PublicListUser[]> => {
  try {
    const users = await prisma.user.findMany({
      where: { is_youth: true },
    });
    const mapped = await mapUsersToPublicUsersWithRating(users, true);
    // Iedereen: de frontend toont standaard enkel actieve leden ("Alle spelers" toont de rest)
    return withBlitzRatings(mapped);
  } catch (error) {
    throw handleDBError(error);
  }
};

export const getUserById = async (user_id: number): Promise<PublicUser> => {
  try {
    const user = await prisma.user.findUnique({
      where: {
        user_id,
      }
    });

    if (!user) {
      throw ServiceError.notFound('No user with this id exists');
    }

    return makeExposedUser(user);
  } catch (error) {
    throw handleDBError(error);
  }
};

export const getUserByNaam = async (voornaam: string, achternaam: string): Promise<PublicUser | null> => {
  try {
    const user = await prisma.user.findFirst({
      where: {
        voornaam,
        achternaam,
      }
    });

    if (!user) {
      return null;
    }
    const [withBlitz] = await withBlitzRatings([makeExposedUser(user)]);
    return withBlitz ?? null;
  } catch (error) {
    throw handleDBError(error);
  }
};

export const login = async (
  email: string,
  password: string,
): Promise<string> => {
  // Trim trailing spaces from password
  const trimmedPassword = password.trim();
  
  const user = await prisma.user.findUnique({ where: { email } }); 

  if (!user) {
    throw ServiceError.unauthorized(
      'The given email and password do not match',
    );
  }

  const passwordValid = await verifyPassword(trimmedPassword, user.password_hash);

  if (!passwordValid) {
    throw ServiceError.unauthorized(
      'The given email and password do not match',
    );
  }

  // Parse roles from JSON string if needed
  const userWithParsedRoles = {
    ...user,
    roles: typeof user.roles === 'string' ? JSON.parse(user.roles) : user.roles
  };
  
  return await generateJWT(userWithParsedRoles); 
};

export const register = async (user: RegisterUserRequest): Promise<string> => {
  try {
    const { password, roles, ...userDataWithoutPassword } = user;
    
    // Trim trailing spaces from password
    const trimmedPassword = password.trim();
    const passwordHash = await hashPassword(trimmedPassword);
    
    // Process roles according to the new logic
    let finalRoles: string[] = [];
    
    if (!roles || roles.length === 0) {
      // If no roles are selected, default to "user"
      finalRoles = ["user"];
    } else if (roles.includes("exlid")) {
      // If "exlid" is selected, only "exlid" role (no other roles)
      finalRoles = ["exlid"];
    } else {
      // If other roles are selected, add them to the array (including "user" if not already present)
      finalRoles = [...roles];
      if (!finalRoles.includes("user")) {
        finalRoles.push("user");
      }
    }

    const createdUser = await prisma.user.create({
      data: {
        ...userDataWithoutPassword,
        schaakrating_elo: user.schaakrating_elo ?? 0,
        password_hash: passwordHash,
        roles: JSON.stringify(finalRoles),
      },
    });
    
    if(!createdUser){
      throw ServiceError.internalServerError("An unexpected error occurred when creating the user");
    }
    
    // Parse roles from JSON string if needed
    const userWithParsedRoles = {
      ...createdUser,
      roles: typeof createdUser.roles === 'string' ? JSON.parse(createdUser.roles) : createdUser.roles
    };
    
    return generateJWT(userWithParsedRoles);
  } catch (error: any) {
    throw handleDBError(error);
  }
};


export const updateUser = async (user_id: number, changes: UserUpdateInput): Promise<PublicUser> => {
  try {
    const { roles, ...userDataWithoutPassword } = changes;
    
    // Process roles according to the new logic
    let finalRoles: string[] = [];
    
    if (!roles || roles.length === 0) {
      // If no roles are selected, default to "user"
      finalRoles = ["user"];
    } else if (roles.includes("exlid")) {
      // If "exlid" is selected, only "exlid" role (no other roles)
      finalRoles = ["exlid"];
    } else {
      // If other roles are selected, add them to the array (including "user" if not already present)
      finalRoles = [...roles];
      if (!finalRoles.includes("user")) {
        finalRoles.push("user");
      }
    }

    // Clean up the data - convert empty strings to null for optional fields
    const cleanedData: any = { ...userDataWithoutPassword };
    
    // Convert empty strings to null for optional fields
    if (cleanedData.email === '') {
      cleanedData.email = null;
    }
    if (cleanedData.guardian_email === '') {
      cleanedData.guardian_email = null;
    }
    if (cleanedData.tel_nummer === '') {
      cleanedData.tel_nummer = null;
    }
    if (cleanedData.vast_nummer === '') {
      cleanedData.vast_nummer = null;
    }
    if (cleanedData.guardian_phone === '') {
      cleanedData.guardian_phone = null;
    }
    if (cleanedData.fide_id === '') {
      cleanedData.fide_id = null;
    }
    if (cleanedData.max_rating === '') {
      cleanedData.max_rating = null;
    }
    // Niet (meer) overleden: geen overlijdensjaar bewaren
    if (cleanedData.overleden === false) {
      cleanedData.overlijdensjaar = null;
    }

    const user = await prisma.user.update({
      where: { user_id },
      data: {
        ...cleanedData,
        roles: JSON.stringify(finalRoles),
      },
    });

    return makeExposedUser(user);
  } catch (error) {
    throw handleDBError(error);
  }
};

export const updatePassword = async (userId: number, currentPassword: string, newPassword: string): Promise<void> => {
  try {
    // Trim trailing spaces from passwords
    const trimmedCurrentPassword = currentPassword.trim();
    const trimmedNewPassword = newPassword.trim();
    
    const user = await prisma.user.findUnique({ where: { user_id: userId } });

    if (!user) {
      throw ServiceError.notFound('User not found');
    }

    const passwordValid = await verifyPassword(trimmedCurrentPassword, user.password_hash);

    if (!passwordValid) {
      throw ServiceError.unauthorized('Current password is incorrect');
    }

    const newPasswordHash = await hashPassword(trimmedNewPassword);

    await prisma.user.update({
      where: { user_id: userId },
      data: { password_hash: newPasswordHash },
    });
  } catch (error) {
    throw handleDBError(error);
  }
};

export const removeUser = async (user_id: number): Promise<void> => {
  try {
    // First, delete all related data to avoid foreign key constraint violations
    await prisma.$transaction(async (tx) => {
      // Delete games where user is speler1, speler2, or winnaar
      await tx.game.deleteMany({
        where: {
          OR: [
            { speler1_id: user_id },
            { speler2_id: user_id },
            { winnaar_id: user_id }
          ]
        }
      });

      // Delete participations
      await tx.participation.deleteMany({
        where: { user_id }
      });

      // Delete password reset tokens
      await tx.passwordResetToken.deleteMany({
        where: { user_id }
      });

      // Finally, delete the user
      await tx.user.delete({
        where: { user_id }
      });
    });
  } catch (error) {
    throw handleDBError(error);
  }
};

export const checkAndParseSession = async (
  authHeader?: string,
): Promise<SessionInfo> => {
  if (!authHeader) {
    throw ServiceError.unauthorized('You need to be signed in');
  }

  if (!authHeader.startsWith('Bearer ')) {
    throw ServiceError.unauthorized('Invalid authentication token');
  }

  const authToken = authHeader.substring(7);

  try {
    const { roles, sub } = await verifyJWT(authToken); 

    // Ensure roles is always an array and parse JSON if needed
    let rolesArray: string[] = [];
    if (Array.isArray(roles)) {
      rolesArray = roles;
    } else if (typeof roles === 'string') {
      try {
        rolesArray = JSON.parse(roles);
      } catch (e) {
        rolesArray = [];
      }
    }

    return {
      userId: Number(sub),
      roles: rolesArray,
    };
  } catch (error: any) {
    getLogger().error(error.message, { error });

    if (error instanceof jwt.TokenExpiredError) {
      throw ServiceError.unauthorized('The token has expired');
    } else if (error instanceof jwt.JsonWebTokenError) {
      throw ServiceError.unauthorized(
        `Invalid authentication token: ${error.message}`,
      );
    } else {
      throw ServiceError.unauthorized(error.message);
    }
  }
};

