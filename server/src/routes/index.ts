// Collects every route file under /api.
import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate';
import activityLogRoutes from './activityLogRoutes';
import alertRoutes from './alertRoutes';
import attendanceRoutes from './attendanceRoutes';
import authRoutes from './authRoutes';
import bookingRoutes from './bookingRoutes';
import dashboardRoutes from './dashboardRoutes';
import memberRoutes from './memberRoutes';
import membershipRoutes from './membershipRoutes';
import notificationRoutes from './notificationRoutes';
import paymentRoutes from './paymentRoutes';
import planRoutes from './planRoutes';
import trainerRoutes from './trainerRoutes';
import userRoutes from './userRoutes';
import workoutRoutes from './workoutRoutes';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok' } });
});

router.use('/auth', authRoutes); // login/logout are public; the other auth routes check the cookie themselves

// Everything below requires a valid login cookie.
router.use(authenticate);
router.use('/users', userRoutes);
router.use('/members', memberRoutes);
router.use('/trainers', trainerRoutes);
router.use('/plans', planRoutes);
router.use('/memberships', membershipRoutes);
router.use('/payments', paymentRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/bookings', bookingRoutes);
router.use('/workout-plans', workoutRoutes);
router.use('/alerts', alertRoutes);
router.use('/notifications', notificationRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/activity-logs', activityLogRoutes);

export default router;
