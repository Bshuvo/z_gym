import { Router } from 'express';
import * as payments from '../controllers/paymentController';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import { idParamSchema } from '../validators/common';
import {
  createPaymentSchema,
  listPaymentsQuerySchema,
  updatePaymentStatusSchema,
} from '../validators/payment.validators';

const router = Router();
const staff = authorize('ADMIN', 'RECEPTIONIST');
const staffOrMember = authorize('ADMIN', 'RECEPTIONIST', 'MEMBER'); // members only see their own (service checks)

router.get('/', staff, validate({ query: listPaymentsQuerySchema }), payments.list);
router.post('/', staff, validate({ body: createPaymentSchema }), payments.create);
router.get('/:id', staffOrMember, validate({ params: idParamSchema }), payments.getOne);
router.get('/:id/receipt', staffOrMember, validate({ params: idParamSchema }), payments.receipt);
router.patch('/:id/status', authorize('ADMIN'), validate({ params: idParamSchema, body: updatePaymentStatusSchema }), payments.updateStatus);

export default router;
