import { Router } from 'express';
import { MixerController } from '../controllers/mixer.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import {
  validateObjectId,
  validateQuery,
  validateRequest,
} from '../middlewares/validate.middleware.js';
import { taggingRateLimiter } from '../middlewares/rate-limit.middleware.js';
import { uploadProfilePhotoMiddleware } from '../middlewares/upload.middleware.js';
import {
  mixerQuerySchema,
  createMixerTagSchema,
  matchesQuerySchema,
  createConnectionRequestSchema,
  respondConnectionRequestSchema,
  createDiscussionMessageSchema,
  discussionQuerySchema,
  photoQuerySchema,
} from '../validators/mixer.validator.js';

const router = Router();

// Every mixer route requires authentication
router.use(authenticate);

// Retrieve authenticated user's mutual matches (must precede /:eventId)
router.get(
  '/matches',
  validateQuery(matchesQuerySchema),
  MixerController.getMyMatches
);

// Retrieve details for a specific mutual match (participant-only)
router.get(
  '/matches/:matchId',
  validateObjectId('matchId'),
  MixerController.getMatchById
);

// Check mixer eligibility & 24-hour window timing for a specific event
router.get(
  '/:eventId/availability',
  validateObjectId('eventId'),
  MixerController.getAvailability
);

// Retrieve eligible verified attendees for the active mixer window
router.get(
  '/:eventId',
  validateObjectId('eventId'),
  validateQuery(mixerQuerySchema),
  MixerController.getAttendees
);

// Privately tag an eligible verified attendee during the active 24-hour window
router.post(
  '/:eventId/tags',
  validateObjectId('eventId'),
  taggingRateLimiter,
  validateRequest(createMixerTagSchema),
  MixerController.createTag
);

// Explicit Connection Requests (consent-first)
router.get(
  '/:eventId/connections',
  validateObjectId('eventId'),
  MixerController.getConnectionRequests
);

router.post(
  '/:eventId/connections',
  validateObjectId('eventId'),
  taggingRateLimiter,
  validateRequest(createConnectionRequestSchema),
  MixerController.sendConnectionRequest
);

router.patch(
  '/connections/:requestId',
  validateObjectId('requestId'),
  validateRequest(respondConnectionRequestSchema),
  MixerController.respondToConnectionRequest
);

// Event-Specific Group Discussions
router.get(
  '/:eventId/discussions',
  validateObjectId('eventId'),
  validateQuery(discussionQuerySchema),
  MixerController.getDiscussionMessages
);

router.post(
  '/:eventId/discussions',
  validateObjectId('eventId'),
  taggingRateLimiter,
  validateRequest(createDiscussionMessageSchema),
  MixerController.postDiscussionMessage
);

router.delete(
  '/:eventId/discussions/:messageId',
  validateObjectId('eventId'),
  validateObjectId('messageId'),
  MixerController.deleteDiscussionMessage
);

// Event Photo Sharing
router.get(
  '/:eventId/photos',
  validateObjectId('eventId'),
  validateQuery(photoQuerySchema),
  MixerController.getEventPhotos
);

router.post(
  '/:eventId/photos',
  validateObjectId('eventId'),
  uploadProfilePhotoMiddleware,
  MixerController.uploadEventPhoto
);

router.delete(
  '/:eventId/photos/:photoId',
  validateObjectId('eventId'),
  validateObjectId('photoId'),
  MixerController.deleteEventPhoto
);

export default router;

