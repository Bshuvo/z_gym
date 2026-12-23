import { Router } from 'express';
import * as trainers from '../controllers/trainerController';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import { slotsQuerySchema } from '../validators/booking.validators';
import { idParamSchema } from '../validators/common';
import {
  availabilitySchema,
  createTrainerSchema,
  updateTrainerSchema,
} from '../validators/trainer.validators';

const router = Router();

router.get('/', trainers.list);
router.post('/', authorize('ADMIN'), validate({ body: createTrainerSchema }), trainers.create);

// "me/members" must be declared BEFORE "/:id" or Express would treat "me" as an id.
router.get('/me/members', authorize('TRAINER'), trainers.myMembers);

router.get('/:id', validate({ params: idParamSchema }), trainers.getOne);
router.patch('/:id', authorize('ADMIN', 'TRAINER'), validate({ params: idParamSchema, body: updateTrainerSchema }), trainers.update);
router.put('/:id/availability', authorize('ADMIN', 'TRAINER'), validate({ params: idParamSchema, body: availabilitySchema }), trainers.setAvailability);
router.get('/:id/slots', validate({ params: idParamSchema, query: slotsQuerySchema }), trainers.busySlots);

export default router;
