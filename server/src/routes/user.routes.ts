import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { authenticate, optionalAuth } from '../middlewares/auth.middleware';
import { uploadImageMiddleware } from '../middlewares/upload.middleware';
import { asyncHandler } from '../utils/errors';

const router = Router();

router.get('/me/settings', authenticate, asyncHandler(userController.getSettings));
router.patch('/me/settings', authenticate, asyncHandler(userController.updateSettings));
router.get('/me/blocks', authenticate, asyncHandler(userController.getBlockedUsers));
router.patch('/me', authenticate, asyncHandler(userController.updateProfile));
router.post(
  '/me/avatar',
  authenticate,
  uploadImageMiddleware('avatars').single('avatar'),
  asyncHandler(userController.updateAvatar)
);
router.post(
  '/me/cover',
  authenticate,
  uploadImageMiddleware('covers').single('cover'),
  asyncHandler(userController.updateCover)
);
router.delete('/me', authenticate, asyncHandler(userController.deleteAccount));

router.get('/:username', optionalAuth, asyncHandler(userController.getUserByUsername));
router.get('/:id/followers', optionalAuth, asyncHandler(userController.getFollowers));
router.get('/:id/following', optionalAuth, asyncHandler(userController.getFollowing));
router.post('/:id/follow', authenticate, asyncHandler(userController.followUser));
router.delete('/:id/follow', authenticate, asyncHandler(userController.unfollowUser));
router.post('/:id/block', authenticate, asyncHandler(userController.blockUser));
router.delete('/:id/block', authenticate, asyncHandler(userController.unblockUser));

export default router;
