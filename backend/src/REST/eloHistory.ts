import Router from '@koa/router';
import Joi from 'joi';
import validate from '../core/validation';
import * as eloHistoryService from '../service/eloHistoryService';
import * as blitzRatingService from '../service/blitzRatingService';
import * as fideRatingService from '../service/fideRatingService';
import type { ChessAppContext, ChessAppState } from '../types/koa';

/**
 * @api {get} /elo-history/user/:user_id Get historical Elo ratings for a user
 * @apiName GetUserEloHistory
 * @apiGroup EloHistory
 *
 * @apiParam {Number} user_id De ID van de speler.
 *
 * @apiSuccess {Object[]} items Historische ratingpunten (chronologisch), {period, rating}.
 */
const getUserEloHistory = async (ctx: any) => {
  const userId = Number(ctx.params.user_id);
  const history = await eloHistoryService.getEloHistoryForUser(userId);
  ctx.body = { items: history };
};
getUserEloHistory.validationScheme = {
  params: {
    user_id: Joi.number().integer().positive(),
  },
};

/**
 * @api {get} /elo-history/user/:user_id/blitz Get blitz rating history for a user
 * @apiName GetUserBlitzHistory
 * @apiGroup EloHistory
 *
 * @apiParam {Number} user_id De ID van de speler.
 *
 * @apiSuccess {Object[]} items Blitzrating na elk blitztoernooi (chronologisch),
 *   {period, rating, rating_change, games, tournament}. Los van de ELIO.
 */
const getUserBlitzHistory = async (ctx: any) => {
  const userId = Number(ctx.params.user_id);
  const history = await blitzRatingService.getBlitzHistoryForUser(userId);
  ctx.body = { items: history };
};
getUserBlitzHistory.validationScheme = getUserEloHistory.validationScheme;

/**
 * @api {get} /elo-history/user/:user_id/fide Get FIDE rating history for a user
 * @apiName GetUserFideHistory
 * @apiGroup EloHistory
 *
 * @apiParam {Number} user_id De ID van de speler.
 *
 * @apiSuccess {Number} fide_id FIDE ID van de speler (null als die er niet is).
 * @apiSuccess {Object[]} items Maandelijkse FIDE-ratings (chronologisch),
 *   {period, rating, rapid, blitz}, opgehaald bij ratings.fide.com. Leeg als FIDE niet bereikbaar is.
 */
const getUserFideHistory = async (ctx: any) => {
  const userId = Number(ctx.params.user_id);
  ctx.body = await fideRatingService.getFideHistoryForUser(userId);
};
getUserFideHistory.validationScheme = getUserEloHistory.validationScheme;

/**
 * @api {get} /elo-history/user/:user_id/tournaments ELIO-bijdragen per toernooi
 * @apiName GetUserEloContributions
 * @apiGroup EloHistory
 *
 * @apiParam {Number} user_id De ID van de speler.
 *
 * @apiSuccess {Object[]} items Per herfst-/lentecompetitie {tournament_id, naam, class_name,
 *   period (maand van de laatste speeldag), rating_change}.
 */
const getUserEloContributions = async (ctx: any) => {
  const userId = Number(ctx.params.user_id);
  ctx.body = { items: await eloHistoryService.getEloContributionsForUser(userId) };
};
getUserEloContributions.validationScheme = getUserEloHistory.validationScheme;

export default (parent: Router<ChessAppState, ChessAppContext>) => {
  const router = new Router({
    prefix: '/elo-history',
  });

  // Publiek leesbaar: profielen zijn ook publiek
  router.get('/user/:user_id', validate(getUserEloHistory.validationScheme), getUserEloHistory);
  router.get('/user/:user_id/blitz', validate(getUserBlitzHistory.validationScheme), getUserBlitzHistory);
  router.get('/user/:user_id/tournaments', validate(getUserEloContributions.validationScheme), getUserEloContributions);
  router.get('/user/:user_id/fide', validate(getUserFideHistory.validationScheme), getUserFideHistory);

  parent.use(router.routes()).use(router.allowedMethods());
};
