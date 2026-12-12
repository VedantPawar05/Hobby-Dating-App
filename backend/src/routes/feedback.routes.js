import { Router } from 'express';
import { FeedbackController } from '../controllers/feedback.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validateRequest, validateObjectId } from '../middlewares/validate.middleware.js';
import { submitFeedbackSchema } from '../validators/feedback.validator.js';

const router = Router();

router.get(
  '/events/:eventId/me',
  authenticate,
  validateObjectId('eventId'),
  FeedbackController.getMyFeedbackStatus
);

router.post(
  '/events/:eventId',
  authenticate,
  validateObjectId('eventId'),
  validateRequest(submitFeedbackSchema),
  FeedbackController.submitFeedback
);

export default router;
