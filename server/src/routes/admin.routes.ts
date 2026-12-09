import { Router } from 'express';
import * as adminController from '../controllers/admin.controller';
import { authenticate, requireRole } from '../middlewares/auth.middleware';
import { asyncHandler } from '../utils/errors';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/dashboard', asyncHandler(adminController.getDashboard));
router.get('/users', asyncHandler(adminController.listUsers));
router.patch('/users/:id/status', asyncHandler(adminController.updateUserStatus));
router.delete('/users/:id', asyncHandler(adminController.deleteUser));

router.get('/videos', asyncHandler(adminController.listVideos));
router.patch('/videos/:id/status', asyncHandler(adminController.updateVideoStatus));
router.delete('/videos/:id', asyncHandler(adminController.deleteVideo));

router.get('/comments', asyncHandler(adminController.listComments));
router.delete('/comments/:id', asyncHandler(adminController.deleteComment));

router.get('/reports', asyncHandler(adminController.listReports));
router.patch('/reports/:id', asyncHandler(adminController.resolveReport));

router.get('/config', asyncHandler(adminController.getSystemConfig));
router.patch('/config', asyncHandler(adminController.updateSystemConfig));

export default router;
