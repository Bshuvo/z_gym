import { Router } from 'express';
import * as plans from '../controllers/planController';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import { idParamSchema } from '../validators/common';
import { createPlanSchema, updatePlanSchema } from '../validators/plan.validators';

const router = Router();

router.get('/', plans.list); // any logged-in user (members see active plans only)
router.post('/', authorize('ADMIN'), validate({ body: createPlanSchema }), plans.create);
router.patch('/:id', authorize('ADMIN'), validate({ params: idParamSchema, body: updatePlanSchema }), plans.update);

export default router;
