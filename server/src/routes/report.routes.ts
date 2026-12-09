import { Router } from 'express';
import * as reportController from '../controllers/report.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { asyncHandler } from '../utils/errors';

const router = Router();

router.post('/', authenticate, asyncHandler(reportController.createReport));

export default router;
