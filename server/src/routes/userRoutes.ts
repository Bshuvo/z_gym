import { Router } from 'express';
import * as users from '../controllers/userController';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import { idParamSchema, isActiveBodySchema } from '../validators/common';
import { changeRoleSchema, createStaffSchema, listUsersQuerySchema } from '../validators/user.validators';

const router = Router();
router.use(authorize('ADMIN')); // every route in this file is admin-only

router.get('/', validate({ query: listUsersQuerySchema }), users.list);
router.post('/', validate({ body: createStaffSchema }), users.createStaff);
router.patch('/:id/role', validate({ params: idParamSchema, body: changeRoleSchema }), users.changeRole);
router.patch('/:id/status', validate({ params: idParamSchema, body: isActiveBodySchema }), users.setActive);

export default router;
