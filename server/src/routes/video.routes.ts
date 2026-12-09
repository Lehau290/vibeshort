import { Router } from 'express';
import * as videoController from '../controllers/video.controller';
import * as commentController from '../controllers/comment.controller';
import { authenticate, optionalAuth } from '../middlewares/auth.middleware';
import { uploadLimiter } from '../middlewares/rateLimit.middleware';
import { uploadVideoAndThumbMiddleware } from '../middlewares/upload.middleware';
import { asyncHandler } from '../utils/errors';

const router = Router();

router.get('/feed', optionalAuth, asyncHandler(videoController.getFeed));
router.get('/following', authenticate, asyncHandler(videoController.getFollowingFeed));
router.get('/trending', optionalAuth, asyncHandler(videoController.getTrendingFeed));
router.get('/explore', optionalAuth, asyncHandler(videoController.getExploreData));
router.get('/user/:username', optionalAuth, asyncHandler(videoController.getUserVideos));
router.get('/stream/:filename', asyncHandler(videoController.streamVideo));

router.post(
  '/',
  authenticate,
  uploadLimiter,
  uploadVideoAndThumbMiddleware.fields([
    { name: 'video', maxCount: 1 },
    { name: 'thumbnail', maxCount: 1 },
  ]),
  asyncHandler(videoController.uploadVideo)
);

router.get('/:id', optionalAuth, asyncHandler(videoController.getVideoById));
router.patch('/:id', authenticate, asyncHandler(videoController.updateVideo));
router.delete('/:id', authenticate, asyncHandler(videoController.deleteVideo));
router.post('/:id/view', optionalAuth, asyncHandler(videoController.recordView));
router.post('/:id/like', authenticate, asyncHandler(videoController.likeVideo));
router.delete('/:id/like', authenticate, asyncHandler(videoController.unlikeVideo));
router.post('/:id/save', authenticate, asyncHandler(videoController.saveVideo));
router.delete('/:id/save', authenticate, asyncHandler(videoController.unsaveVideo));
router.post('/:id/share', optionalAuth, asyncHandler(videoController.shareVideo));

// Video comments
router.get('/:id/comments', optionalAuth, asyncHandler(commentController.getVideoComments));
router.post('/:id/comments', authenticate, asyncHandler(commentController.createComment));

export default router;
