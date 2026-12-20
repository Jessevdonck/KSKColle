import Router from '@koa/router';
import Joi from 'joi';
import validate from '../core/validation';
import * as honorService from '../service/honorService';
import { withShortLivedCache } from '../core/withShortLivedCache';
import type { ChessAppContext, ChessAppState } from '../types/koa';

/**
 * @api {get} /honors Get all tournament honors
 * @apiName GetAllHonors
 * @apiGroup Honor
 *
 * @apiSuccess {Object[]} items Podia per afgesloten toernooi (erelijsten).
 */
const getAllHonors = async (ctx: any) => {
  // Berekend over alle afgesloten toernooien: kort cachen (een afgesloten toernooi verschijnt na max. 1 minuut)
  const honors = await withShortLivedCache('honors:all', 60_000, () => honorService.getAllHonors());
  ctx.body = { items: honors };
};
getAllHonors.validationScheme = null;

/**
 * @api {get} /honors/user/:user_id Get honors for a user
 * @apiName GetUserHonors
 * @apiGroup Honor
 *
 * @apiParam {Number} user_id De ID van de speler.
 *
 * @apiSuccess {Object[]} items Palmares van de speler.
 */
const getUserHonors = async (ctx: any) => {
  const userId = Number(ctx.params.user_id);
  const honors = await honorService.getHonorsForUser(userId);
  ctx.body = { items: honors };
};
getUserHonors.validationScheme = {
  params: {
    user_id: Joi.number().integer().positive(),
  },
};

/**
 * @api {get} /honors/user/:user_id/placements Get final placements for a user
 * @apiName GetUserPlacements
 * @apiGroup Honor
 *
 * @apiParam {Number} user_id De ID van de speler.
 *
 * @apiSuccess {Object[]} items Eindrang per afgesloten toernooi (palmares-tabel op het profiel).
 */
const getUserPlacements = async (ctx: any) => {
  const userId = Number(ctx.params.user_id);
  ctx.body = { items: await honorService.getPlacementsForUser(userId) };
};
getUserPlacements.validationScheme = getUserHonors.validationScheme;

export default (parent: Router<ChessAppState, ChessAppContext>) => {
  const router = new Router({
    prefix: '/honors',
  });

  // Publiek leesbaar: erelijsten en profielen zijn ook publiek
  router.get('/', validate(getAllHonors.validationScheme), getAllHonors);
  router.get('/user/:user_id', validate(getUserHonors.validationScheme), getUserHonors);
  router.get('/user/:user_id/placements', validate(getUserPlacements.validationScheme), getUserPlacements);

  parent.use(router.routes()).use(router.allowedMethods());
};
