import { Router } from 'express';
import * as logs from '../controllers/activityLogController';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import { listActivityLogsQuerySchema } from '../validators/misc.validators';

const router = Router();

router.get('/', authorize('ADMIN'), validate({ query: listActivityLogsQuerySchema }), logs.list);

export default router;
