import { Router } from 'express';
import * as commentController from '../controllers/comment.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { asyncHandler } from '../utils/errors';

const router = Router();

router.patch('/:id', authenticate, asyncHandler(commentController.updateComment));
router.delete('/:id', authenticate, asyncHandler(commentController.deleteComment));
router.post('/:id/like', authenticate, asyncHandler(commentController.toggleCommentLike));

export default router;
