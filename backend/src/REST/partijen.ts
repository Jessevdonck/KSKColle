import Router from '@koa/router';
import Joi from 'joi';
import * as partijService from '../service/partijService';
import * as masterService from '../service/masterService';
import type { ChessAppContext, ChessAppState } from '../types/koa';
import validate from '../core/validation';
import { requireAuthentication } from '../core/auth';

/*
 * Partijendatabase. Elke route vereist een login, en de service laat enkel de twee
 * spelers van de partij toe (ook geen admins). Anderen krijgen 404.
 */

const gameIdParams = { game_id: Joi.number().integer().positive().required() };

/** Ruim voldoende voor een lange partij met veel commentaar. */
const MAX_PGN_LENGTH = 100_000;

/**
 * @api {get} /partijen Mijn gespeelde partijen
 * @apiName GetMijnPartijen
 * @apiGroup Partijen
 * @apiPermission authenticated
 * @apiSuccess {Object[]} items Gespeelde partijen van de ingelogde speler, met `heeft_notatie`.
 */
const getMijnPartijen = async (ctx: any) => {
  ctx.body = { items: await partijService.getMijnPartijen(ctx.state.session.userId) };
};
getMijnPartijen.validationScheme = null;

/**
 * @api {get} /partijen/verkenner Partijen voor de openingsverkenner
 * @apiName GetVerkennerPartijen
 * @apiGroup Partijen
 * @apiPermission authenticated
 * @apiSuccess {Object[]} items Ingevoerde partijen van de ingelogde speler, mét `pgn`.
 */
const getVerkennerPartijen = async (ctx: any) => {
  ctx.body = { items: await partijService.getVerkennerPartijen(ctx.state.session.userId) };
};
getVerkennerPartijen.validationScheme = null;

/**
 * @api {get} /partijen/masters Masterpartijen in een stelling
 * @apiName GetMasterStatistiek
 * @apiGroup Partijen
 * @apiPermission authenticated
 * @apiQuery {String} fen De stelling.
 * @apiSuccess {Object} totaal, zetten en partijen uit de masterdatabank van Lichess.
 */
const getMasterStatistiek = async (ctx: any) => {
  ctx.body = await masterService.getMasterStatistiek(String(ctx.query.fen));
};
getMasterStatistiek.validationScheme = {
  query: {
    // Grove FEN-check: stukken, aan zet, rokade, en passant (+ eventueel de tellers)
    fen: Joi.string()
      .max(100)
      .pattern(/^[1-8pnbrqkPNBRQK/]+ [wb] (-|[KQkq]{1,4}) (-|[a-h][36])( \d+ \d+)?$/)
      .required(),
  },
};

/**
 * @api {get} /partijen/:game_id Notatie van een partij
 * @apiName GetPartij
 * @apiGroup Partijen
 * @apiPermission een van de twee spelers van de partij
 * @apiError (404) NotFound Partij bestaat niet, of je speelde ze niet.
 */
const getPartij = async (ctx: any) => {
  ctx.body = await partijService.getPartij(Number(ctx.params.game_id), ctx.state.session.userId);
};
getPartij.validationScheme = { params: gameIdParams };

/**
 * @api {put} /partijen/:game_id Notatie bewaren
 * @apiName SavePartij
 * @apiGroup Partijen
 * @apiPermission een van de twee spelers van de partij
 * @apiBody {String} pgn De partij in PGN, met commentaar.
 * @apiBody {String} [expected_updated_at] `updated_at` van de bewerkte versie (null: nog geen notatie).
 * @apiError (409) Conflict De tegenstander heeft intussen een nieuwere versie bewaard.
 */
const savePartij = async (ctx: any) => {
  const { pgn, expected_updated_at } = ctx.request.body;
  ctx.body = await partijService.savePartij(
    Number(ctx.params.game_id),
    ctx.state.session.userId,
    pgn,
    expected_updated_at,
  );
};
savePartij.validationScheme = {
  params: gameIdParams,
  body: {
    pgn: Joi.string().trim().min(1).max(MAX_PGN_LENGTH).required(),
    expected_updated_at: Joi.date().iso().allow(null).optional(),
  },
};

/**
 * @api {delete} /partijen/:game_id Notatie verwijderen
 * @apiName DeletePartij
 * @apiGroup Partijen
 * @apiPermission een van de twee spelers van de partij
 */
const deletePartij = async (ctx: any) => {
  await partijService.deletePartij(Number(ctx.params.game_id), ctx.state.session.userId);
  ctx.status = 204;
};
deletePartij.validationScheme = { params: gameIdParams };

export default (parent: Router<ChessAppState, ChessAppContext>) => {
  const router = new Router({ prefix: '/partijen' });

  router.get('/', requireAuthentication, validate(getMijnPartijen.validationScheme), getMijnPartijen);
  // Vóór /:game_id, anders matcht die route eerst
  router.get('/verkenner', requireAuthentication, validate(getVerkennerPartijen.validationScheme), getVerkennerPartijen);
  router.get('/masters', requireAuthentication, validate(getMasterStatistiek.validationScheme), getMasterStatistiek);
  router.get('/:game_id', requireAuthentication, validate(getPartij.validationScheme), getPartij);
  router.put('/:game_id', requireAuthentication, validate(savePartij.validationScheme), savePartij);
  router.delete('/:game_id', requireAuthentication, validate(deletePartij.validationScheme), deletePartij);

  parent.use(router.routes()).use(router.allowedMethods());
};
