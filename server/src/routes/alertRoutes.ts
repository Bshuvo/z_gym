import { Router } from 'express';
import * as alerts from '../controllers/alertController';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import { idParamSchema } from '../validators/common';
import { listAlertsQuerySchema } from '../validators/misc.validators';

const router = Router();

router.get('/', authorize('ADMIN', 'RECEPTIONIST'), validate({ query: listAlertsQuerySchema }), alerts.list);
router.post('/run', authorize('ADMIN'), alerts.runNow);
router.patch('/:id/resolve', authorize('ADMIN', 'RECEPTIONIST'), validate({ params: idParamSchema }), alerts.resolve);

export default router;
