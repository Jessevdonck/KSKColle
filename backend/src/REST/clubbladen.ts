import Router from '@koa/router';
import * as clubbladService from '../service/clubbladService';
import type { ChessAppContext, ChessAppState } from '../types/koa';

const router = new Router<ChessAppState, ChessAppContext>({ prefix: '/clubbladen' });

/**
 * GET /api/clubbladen
 *  – alle clubbladen (PDF's) uit de Drive-map, gesorteerd op jaargang en nummer
 */
const getClubbladen = async (ctx: any) => {
  const items = await clubbladService.listClubbladen();
  ctx.set('Cache-Control', 'public, max-age=300');
  ctx.body = { items };
};

export default (parent: Router<ChessAppState, ChessAppContext>) => {
  router.get('/', getClubbladen);
  parent.use(router.routes()).use(router.allowedMethods());
};
