import { Router } from 'express';
import * as bookings from '../controllers/bookingController';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import {
  createBookingSchema,
  listBookingsQuerySchema,
  updateBookingStatusSchema,
} from '../validators/booking.validators';
import { idParamSchema } from '../validators/common';

const router = Router();
const participants = authorize('ADMIN', 'TRAINER', 'MEMBER'); // the service narrows what each role sees

router.get('/', participants, validate({ query: listBookingsQuerySchema }), bookings.list);
router.post('/', authorize('ADMIN', 'MEMBER'), validate({ body: createBookingSchema }), bookings.create);
router.get('/:id', participants, validate({ params: idParamSchema }), bookings.getOne);
router.patch('/:id/status', participants, validate({ params: idParamSchema, body: updateBookingStatusSchema }), bookings.updateStatus);

export default router;
