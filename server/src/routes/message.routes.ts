import { Router } from 'express';
import * as messageController from '../controllers/message.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { asyncHandler } from '../utils/errors';

const router = Router();

router.use(authenticate);
router.get('/', asyncHandler(messageController.getConversations));
router.post('/', asyncHandler(messageController.createOrGetConversation));
router.get('/:id/messages', asyncHandler(messageController.getMessages));
router.post('/:id/messages', asyncHandler(messageController.sendMessage));

export default router;
