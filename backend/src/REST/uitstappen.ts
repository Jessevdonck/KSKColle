import Router from '@koa/router';
import Joi from 'joi';
import validate from '../core/validation';
import { requireAuthentication, makeRequireRole } from '../core/auth';
import Role from '../core/roles';
import * as uitstapService from '../service/uitstapService';
import type { ChessAppContext, ChessAppState } from '../types/koa';

const idParams = { id: Joi.number().integer().positive() };

const uitstapBody = {
  titel: Joi.string().trim().min(1).max(191),
  datum: Joi.alternatives().try(Joi.date(), Joi.string().isoDate()),
  startuur: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).allow('', null).optional(),
  locatie: Joi.string().max(191).allow('', null).optional(),
  beschrijving: Joi.string().max(5000).allow('', null).optional(),
  link: Joi.string().uri({ scheme: ['http', 'https'] }).max(191).allow('', null).optional(),
  deadline: Joi.alternatives().try(Joi.date(), Joi.string().isoDate()).allow('', null).optional(),
};

/**
 * @api {get} /uitstappen Komende uitstappen
 * @apiName GetUitstappen
 * @apiGroup Uitstap
 * @apiQuery {Boolean} [alle] Ook voorbije uitstappen (admin-overzicht).
 * @apiSuccess {Object[]} items Uitstappen met hun deelnemers.
 */
const getUitstappen = async (ctx: any) => {
  ctx.body = { items: await uitstapService.getUitstappen(ctx.query.alle === 'true') };
};
getUitstappen.validationScheme = { query: { alle: Joi.boolean().optional() } };

/**
 * @api {post} /uitstappen Uitstap aanmaken (admin)
 * @apiName CreateUitstap
 * @apiGroup Uitstap
 */
const createUitstap = async (ctx: any) => {
  ctx.status = 201;
  ctx.body = await uitstapService.createUitstap(ctx.request.body);
};
createUitstap.validationScheme = {
  body: { ...uitstapBody, titel: uitstapBody.titel.required(), datum: uitstapBody.datum.required() },
};

/**
 * @api {put} /uitstappen/:id Uitstap wijzigen (admin)
 * @apiName UpdateUitstap
 * @apiGroup Uitstap
 */
const updateUitstap = async (ctx: any) => {
  ctx.body = await uitstapService.updateUitstap(Number(ctx.params.id), ctx.request.body);
};
updateUitstap.validationScheme = {
  params: idParams,
  body: { ...uitstapBody, titel: uitstapBody.titel.optional(), datum: uitstapBody.datum.optional() },
};

/**
 * @api {delete} /uitstappen/:id Uitstap verwijderen (admin)
 * @apiName DeleteUitstap
 * @apiGroup Uitstap
 */
const deleteUitstap = async (ctx: any) => {
  await uitstapService.deleteUitstap(Number(ctx.params.id));
  ctx.status = 204;
};
deleteUitstap.validationScheme = { params: idParams };

/**
 * @api {post} /uitstappen/:id/deelnemen Aanmelden voor een uitstap
 * @apiName JoinUitstap
 * @apiGroup Uitstap
 */
const deelnemen = async (ctx: any) => {
  ctx.body = await uitstapService.deelnemen(Number(ctx.params.id), ctx.state.session.userId);
};
deelnemen.validationScheme = { params: idParams };

/**
 * @api {delete} /uitstappen/:id/deelnemen Afmelden voor een uitstap
 * @apiName LeaveUitstap
 * @apiGroup Uitstap
 */
const afmelden = async (ctx: any) => {
  ctx.body = await uitstapService.afmelden(Number(ctx.params.id), ctx.state.session.userId);
};
afmelden.validationScheme = { params: idParams };

/**
 * @api {delete} /uitstappen/:id/deelnemers/:user_id Deelnemer verwijderen (admin)
 * @apiName RemoveUitstapDeelnemer
 * @apiGroup Uitstap
 */
const removeDeelnemer = async (ctx: any) => {
  ctx.body = await uitstapService.afmelden(Number(ctx.params.id), Number(ctx.params.user_id));
};
removeDeelnemer.validationScheme = {
  params: { ...idParams, user_id: Joi.number().integer().positive() },
};

export default (parent: Router<ChessAppState, ChessAppContext>) => {
  const router = new Router({ prefix: '/uitstappen' });
  const requireAdmin = makeRequireRole(Role.ADMIN);
  // Enkel (huidige) leden kunnen zich aanmelden, geen ex-leden
  const requireMember = makeRequireRole([Role.USER, Role.ADMIN, Role.BESTUURSLID]);

  router.get('/', validate(getUitstappen.validationScheme), getUitstappen);
  router.post('/', requireAuthentication, requireAdmin, validate(createUitstap.validationScheme), createUitstap);
  router.put('/:id', requireAuthentication, requireAdmin, validate(updateUitstap.validationScheme), updateUitstap);
  router.delete('/:id', requireAuthentication, requireAdmin, validate(deleteUitstap.validationScheme), deleteUitstap);
  router.post('/:id/deelnemen', requireAuthentication, requireMember, validate(deelnemen.validationScheme), deelnemen);
  router.delete('/:id/deelnemen', requireAuthentication, validate(afmelden.validationScheme), afmelden);
  router.delete(
    '/:id/deelnemers/:user_id',
    requireAuthentication,
    requireAdmin,
    validate(removeDeelnemer.validationScheme),
    removeDeelnemer,
  );

  parent.use(router.routes()).use(router.allowedMethods());
};
