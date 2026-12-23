import { Router } from 'express';
import * as notifications from '../controllers/notificationController';
import { validate } from '../middlewares/validate';
import { idParamSchema } from '../validators/common';
import { listNotificationsQuerySchema } from '../validators/misc.validators';

const router = Router();

// Any logged-in user, but every query is filtered by req.user.id inside the service.
router.get('/', validate({ query: listNotificationsQuerySchema }), notifications.list);
router.get('/unread-count', notifications.unreadCount);
router.patch('/read-all', notifications.markAllRead);
router.patch('/:id/read', validate({ params: idParamSchema }), notifications.markRead);

export default router;
