import { Router } from 'express';
import * as attendance from '../controllers/attendanceController';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import { idParamSchema } from '../validators/common';
import { listAttendanceQuerySchema, qrBodySchema } from '../validators/attendance.validators';

const router = Router();
router.use(authorize('ADMIN', 'RECEPTIONIST')); // front-desk operations

router.get('/', validate({ query: listAttendanceQuerySchema }), attendance.list);
router.post('/validate', validate({ body: qrBodySchema }), attendance.validate);
router.post('/check-in', validate({ body: qrBodySchema }), attendance.checkIn);
router.post('/:id/check-out', validate({ params: idParamSchema }), attendance.checkOut);

export default router;
