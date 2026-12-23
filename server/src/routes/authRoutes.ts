import { Router } from 'express';
import * as auth from '../controllers/authController';
import { authenticate } from '../middlewares/authenticate';
import { validate } from '../middlewares/validate';
import { changePasswordSchema, loginSchema, updateProfileSchema } from '../validators/auth.validators';

const router = Router();

// Public: anyone can try to log in (and log out)
router.post('/login', validate({ body: loginSchema }), auth.login);
router.post('/logout', auth.logout);

// Protected: need a valid cookie
router.get('/me', authenticate, auth.me);
router.patch('/me', authenticate, validate({ body: updateProfileSchema }), auth.updateMe);
router.patch('/change-password', authenticate, validate({ body: changePasswordSchema }), auth.changePassword);

export default router;
