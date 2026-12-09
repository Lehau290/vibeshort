import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { csrfOriginGuard } from '../middlewares/csrf.middleware';
import { authLimiter } from '../middlewares/rateLimit.middleware';
import { asyncHandler } from '../utils/errors';

const router = Router();

router.post('/register', authLimiter, asyncHandler(authController.register));
router.post('/login', authLimiter, asyncHandler(authController.login));
router.post('/logout', csrfOriginGuard, asyncHandler(authController.logout));
router.post('/refresh', csrfOriginGuard, asyncHandler(authController.refresh));
router.post('/forgot-password', authLimiter, asyncHandler(authController.forgotPassword));
router.post('/reset-password', authLimiter, asyncHandler(authController.resetPassword));
router.post('/change-password', authenticate, asyncHandler(authController.changePassword));
router.get('/me', authenticate, asyncHandler(authController.me));
router.get('/sessions', authenticate, asyncHandler(authController.getSessions));
router.delete('/sessions/:id', authenticate, asyncHandler(authController.revokeSession));

export default router;
