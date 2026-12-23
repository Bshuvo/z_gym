import { Router } from 'express';
import * as dashboard from '../controllers/dashboardController';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import { rangeQuerySchema } from '../validators/common';

const router = Router();
router.use(authorize('ADMIN', 'RECEPTIONIST')); // receptionists get the same data minus money

router.get('/summary', validate({ query: rangeQuerySchema }), dashboard.summary);
router.get('/charts', validate({ query: rangeQuerySchema }), dashboard.charts);

export default router;
