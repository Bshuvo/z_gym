import { Router } from 'express';
import * as members from '../controllers/memberController';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import { idParamSchema, isActiveBodySchema } from '../validators/common';
import {
  createMemberSchema,
  listMembersQuerySchema,
  updateMemberSchema,
} from '../validators/member.validators';

const router = Router();
const idParam = validate({ params: idParamSchema });

router.get('/', authorize('ADMIN', 'RECEPTIONIST'), validate({ query: listMembersQuerySchema }), members.list);
router.post('/', authorize('ADMIN', 'RECEPTIONIST'), validate({ body: createMemberSchema }), members.create);

// All roles may call this; the SERVICE decides who may see which member (ownership check).
router.get('/:id', idParam, members.getOne);

router.patch('/:id', authorize('ADMIN', 'RECEPTIONIST'), validate({ params: idParamSchema, body: updateMemberSchema }), members.update);
router.patch('/:id/status', authorize('ADMIN'), validate({ params: idParamSchema, body: isActiveBodySchema }), members.setActive);

// Staff or the member themself (the controller/service compares ids).
router.get('/:id/qr', authorize('ADMIN', 'RECEPTIONIST', 'MEMBER'), idParam, members.getQr);
router.get('/:id/memberships', authorize('ADMIN', 'RECEPTIONIST', 'MEMBER'), idParam, members.memberships);
router.get('/:id/payments', authorize('ADMIN', 'RECEPTIONIST', 'MEMBER'), idParam, members.payments);
router.get('/:id/attendance', authorize('ADMIN', 'RECEPTIONIST', 'MEMBER'), idParam, members.attendance);

export default router;
