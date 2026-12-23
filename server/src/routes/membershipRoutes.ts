import { Router } from 'express';
import * as memberships from '../controllers/membershipController';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import { idParamSchema } from '../validators/common';
import {
  assignMembershipSchema,
  expiringQuerySchema,
  listMembershipsQuerySchema,
  renewMembershipSchema,
} from '../validators/membership.validators';

const router = Router();
const staff = authorize('ADMIN', 'RECEPTIONIST');

router.get('/expiring', staff, validate({ query: expiringQuerySchema }), memberships.expiring);
router.get('/', staff, validate({ query: listMembershipsQuerySchema }), memberships.list);
router.post('/', staff, validate({ body: assignMembershipSchema }), memberships.assign);
router.post('/:id/renew', staff, validate({ params: idParamSchema, body: renewMembershipSchema }), memberships.renew);
router.patch('/:id/cancel', authorize('ADMIN'), validate({ params: idParamSchema }), memberships.cancel);

export default router;
