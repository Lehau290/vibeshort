import { Router } from 'express';
import * as searchController from '../controllers/search.controller';
import { authenticate, optionalAuth } from '../middlewares/auth.middleware';
import { asyncHandler } from '../utils/errors';

const router = Router();

router.get('/', optionalAuth, asyncHandler(searchController.searchAll));
router.get('/users', optionalAuth, asyncHandler(searchController.searchUsers));
router.get('/videos', optionalAuth, asyncHandler(searchController.searchVideos));
router.get('/hashtags', optionalAuth, asyncHandler(searchController.searchHashtags));
router.get('/suggestions', optionalAuth, asyncHandler(searchController.getSuggestions));
router.get('/history', authenticate, asyncHandler(searchController.getSearchHistory));
router.delete('/history', authenticate, asyncHandler(searchController.clearSearchHistory));

export default router;
