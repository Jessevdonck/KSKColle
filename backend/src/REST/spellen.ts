import Router from '@koa/router';
import * as spellenService from '../service/spellenService';
import type { ChessAppContext, ChessAppState, KoaContext } from '../types/koa';
import type { CreateSpelRequest, CreateSpelResponse, GetAllSpellenResponse, GetSpelByIdResponse, UpdateSpelRequest, UpdateSpelResponse } from '../types/spel';
import type { IdParams } from '../types/common';
import Joi from 'joi';
import validate from '../core/validation';
import { requireAuthentication, makeRequireRole } from '../core/auth';
import Role from '../core/roles';
import { updateTieBreakAndWins } from '../service/tieBreakService';

/**
 * @api {get} /spel Get all spellen
 * @apiName GetAllSpellen
 * @apiGroup Spel
 * 
 * @apiSuccess {Object[]} items List of all spellen.
 * @apiError (400) BadRequest Invalid data provided.
 * @apiError (401) Unauthorized You need to be authenticated to access this resource.
 * @apiError (403) Forbidden You don't have access to this resource.
 * @apiError (404) NotFound The requested resource could not be found.
 */
const getAllSpellen = async (ctx: KoaContext<GetAllSpellenResponse>) => {
  const spellen =  await spellenService.getAllSpellen();
  ctx.body = {
    items: spellen,
  };
};

getAllSpellen.validationScheme = null;

/**
 * @api {post} /spel Create a new spel
 * @apiName CreateSpel
 * @apiGroup Spel
 * 
 * @apiBody {Number} speler1_id The ID of player 1.
 * @apiBody {Number} speler2_id The ID of player 2.
 * @apiBody {Number} winnaar_id The ID of the winner.
 * @apiBody {Date} datum The date of the game.
 * 
 * @apiSuccess {Object} spel The created spel object.
 * @apiError (400) BadRequest Invalid data provided.
 * @apiError (401) Unauthorized You need to be authenticated to access this resource.
 * @apiError (403) Forbidden You don't have access to this resource.
 * @apiError (404) NotFound The requested resource could not be found.
 */
const createSpel = async (ctx: KoaContext<CreateSpelResponse, void, CreateSpelRequest>) => {
  const newSpel: any = await spellenService.createSpel(ctx.request.body);
  ctx.status = 201; 
  ctx.body = newSpel;
};

createSpel.validationScheme = {
  body: {
    speler1_id: Joi.number().integer().positive(),
    speler2_id: Joi.number().integer().positive(),
    winnaar_id: Joi.number().integer().positive(),
    datum: Joi.date(),
  },
};

/**
 * @api {get} /spel/:id Get spel by ID
 * @apiName GetSpelById
 * @apiGroup Spel
 * @apiParam {Number} id The ID of the spel.
 * 
 * @apiSuccess {Object} spel The spel object.
 * @apiError (400) BadRequest Invalid data provided.
 * @apiError (401) Unauthorized You need to be authenticated to access this resource.
 * @apiError (403) Forbidden You don't have access to this resource.
 * @apiError (404) NotFound The requested resource could not be found.
 */
const getSpelById = async (ctx: KoaContext<GetSpelByIdResponse, IdParams>) => {
  ctx.body = await spellenService.getSpelById(Number(ctx.params.id));
};

getSpelById.validationScheme = {
  params: {
    id: Joi.number().integer().positive(),
  },
};

/**
 * @api {put} /spel/:id Update spel by ID
 * @apiName UpdateSpel
 * @apiGroup Spel
 * @apiParam {Number} id The ID of the spel to update.
 * @apiBody {String} result The updated result of the spel.
 * 
 * @apiSuccess {Object} spel The updated spel object.
 * @apiError (400) BadRequest Invalid data provided.
 * @apiError (401) Unauthorized You need to be authenticated to access this resource.
 * @apiError (403) Forbidden You don't have access to this resource.
 * @apiError (404) NotFound The requested resource could not be found.
 */
const updateSpel = async (
  ctx: KoaContext<UpdateSpelResponse, IdParams, UpdateSpelRequest>
) => {
  const updatedGame = await spellenService.updateSpel(
    Number(ctx.params.id),
    ctx.request.body
  )
  // now `updatedGame.round.tournament` actually exists
  await updateTieBreakAndWins(updatedGame.round.tournament.tournament_id)
  ctx.body = updatedGame
}

updateSpel.validationScheme = {
  params: {
    id: Joi.number().integer().positive().required(),
  },
  body: {
    result: Joi.string().valid(
      "1-0", "0-1", "1/2-1/2", "1-0FF", "0-1FF", "0-0", "not_played"
    ).optional(), 
    uitgestelde_datum: Joi.date().iso().optional()
  },
};

/**
 * @api {delete} /spel/:id Delete spel by ID
 * @apiName DeleteSpel
 * @apiGroup Spel
 * @apiParam {Number} id The ID of the spel to delete.
 * 
 * @apiSuccess (204) NoContent The spel was successfully deleted.
 * @apiError (400) BadRequest Invalid data provided.
 * @apiError (401) Unauthorized You need to be authenticated to access this resource.
 * @apiError (403) Forbidden You don't have access to this resource.
 * @apiError (404) NotFound The requested resource could not be found.
 */
const removeSpel = async (ctx: KoaContext<void, IdParams>) => {
  const spelId = Number(ctx.params.id);
  await spellenService.removeSpel(spelId);
  ctx.status = 204;
};

removeSpel.validationScheme = {
  params: {
    id: Joi.number().integer().positive(),
  },
};

/**
 * @api {get} /spel/speler/:id Get all spellen by player ID
 * @apiName GetSpellenByPlayerId
 * @apiGroup Spel
 * @apiPermission authenticated
 * @apiParam {Number} id The ID of the player.
 * 
 * @apiSuccess {Object[]} items List of spellen for the given player.
 * @apiError (400) BadRequest Invalid data provided.
 * @apiError (401) Unauthorized You need to be authenticated to access this resource.
 * @apiError (403) Forbidden You don't have access to this resource.
 * @apiError (404) NotFound No spellen found for the given player.
 */
const getSpellenByPlayerId = async (ctx: KoaContext<GetAllSpellenResponse, IdParams>) => {
  const playerId = Number(ctx.params.id);
  const spellen = await spellenService.getSpellenByPlayerId(playerId);

  if (!spellen || spellen.length === 0) {
    ctx.status = 404;
    return;
  }

  ctx.body = {
    items: spellen,
  };
};

getSpellenByPlayerId.validationScheme = {
  params: {
    id: Joi.number().integer().positive(),
  },
};

/**
 * @api {get} /spel/speler/:id/public Get all public spellen by player ID
 * @apiName GetPublicSpellenByPlayerId
 * @apiGroup Spel
 * @apiParam {Number} id The ID of the player.
 * 
 * @apiSuccess {Object[]} items List of public spellen for the given player.
 * @apiSuccess {Object[]} absences Afwezigheden (rij zonder tegenstander, "ABS-…" of "0-0") in gewone rondes.
 * @apiError (400) BadRequest Invalid data provided.
 * @apiError (404) NotFound No spellen found for the given player.
 */
const getPublicSpellenByPlayerId = async (ctx: KoaContext<GetAllSpellenResponse, IdParams>) => {
  const playerId = Number(ctx.params.id);
  const [spellen, absences] = await Promise.all([
    spellenService.getSpellenByPlayerId(playerId),
    spellenService.getAbsencesByPlayerId(playerId),
  ]);

  if ((!spellen || spellen.length === 0) && absences.length === 0) {
    ctx.status = 404;
    return;
  }

  ctx.body = {
    items: spellen ?? [],
    // Afwezigheden apart, zodat bestaande lijsten (enkel partijen) ongewijzigd blijven
    absences,
  } as any;
};

getPublicSpellenByPlayerId.validationScheme = {
  params: {
    id: Joi.number().integer().positive(),
  },
};

/**
 * @api {get} /spel/voorspelling Gegevens voor de winstkans van een reeks partijen
 * @apiQuery {Number} tournament_id Toernooi (voor de vorm)
 * @apiQuery {String} pairs Spelersparen, bv. "12-34,56-78"
 * @apiQuery {String} [before] Enkel partijen vóór dit moment (ISO-datum)
 */
const getVoorspelling = async (ctx: KoaContext<any>) => {
  const tournamentId = Number(ctx.query.tournament_id);
  const pairs = String(ctx.query.pairs ?? '')
    .split(',')
    .map((p) => p.split('-').map(Number))
    .filter((p): p is [number, number] => p.length === 2 && p.every((x) => Number.isInteger(x) && x > 0))
    .slice(0, 100);
  const before = ctx.query.before ? new Date(String(ctx.query.before)) : null;
  ctx.body = {
    items: await spellenService.getVoorspellingData(
      tournamentId,
      pairs,
      before && !isNaN(before.getTime()) ? before : null,
    ),
  };
};
getVoorspelling.validationScheme = {
  query: {
    tournament_id: Joi.number().integer().positive().required(),
    pairs: Joi.string().max(2000).required(),
    before: Joi.string().isoDate().optional(),
  },
};

export default (parent: Router<ChessAppState, ChessAppContext>) => {
  const router = new Router({
    prefix: '/spel',
  });

  const requireAdmin = makeRequireRole(Role.ADMIN);

  router.get('/', requireAuthentication, validate(getAllSpellen.validationScheme), getAllSpellen);
  router.get('/voorspelling', validate(getVoorspelling.validationScheme), getVoorspelling);
  router.get('/:id', requireAuthentication, validate(getSpelById.validationScheme), getSpelById);
  router.get('/speler/:id', requireAuthentication, validate(getSpellenByPlayerId.validationScheme),getSpellenByPlayerId);
  router.get('/speler/:id/public', validate(getPublicSpellenByPlayerId.validationScheme), getPublicSpellenByPlayerId);
  router.post('/', requireAuthentication, requireAdmin, validate(createSpel.validationScheme), createSpel);
  router.put('/:id', requireAuthentication, requireAdmin, validate(updateSpel.validationScheme), updateSpel);
  router.delete('/:id', requireAuthentication, requireAdmin, validate(removeSpel.validationScheme), removeSpel);

  parent.use(router.routes()).use(router.allowedMethods());
};