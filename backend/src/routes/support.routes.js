import { Router } from 'express';
import { SupportController } from '../controllers/support.controller.js';
import { optionalAuthenticate } from '../middlewares/auth.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';
import { createRateLimiter } from '../middlewares/rate-limit.middleware.js';
import { createCallbackRequestSchema } from '../validators/support.validator.js';

const router = Router();

const callbackRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many callback requests from this IP address. Please wait before trying again.',
  keyGenerator: (req) => `support_cb_ip:${req.ip || 'unknown'}`,
});

router.post(
  '/callbacks',
  callbackRateLimiter,
  optionalAuthenticate,
  validateRequest(createCallbackRequestSchema),
  SupportController.createCallbackRequest
);

export default router;
