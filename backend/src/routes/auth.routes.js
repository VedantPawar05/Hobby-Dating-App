import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller.js';
import { authenticate, optionalAuthenticate } from '../middlewares/auth.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';
import {
  authIpRateLimiter,
  authAccountRateLimiter,
} from '../middlewares/rate-limit.middleware.js';
import {
  registerSchema,
  loginSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  adminTwoFactorLoginVerifySchema,
} from '../validators/auth.validator.js';

const router = Router();

router.post('/register', authIpRateLimiter, validateRequest(registerSchema), AuthController.register);
router.post(
  '/login',
  authIpRateLimiter,
  authAccountRateLimiter,
  validateRequest(loginSchema),
  AuthController.login
);
router.post(
  '/admin/2fa/verify-login',
  authIpRateLimiter,
  validateRequest(adminTwoFactorLoginVerifySchema),
  AuthController.verifyAdminTwoFactorLogin
);
router.post('/logout', optionalAuthenticate, AuthController.logout);
router.get('/me', authenticate, AuthController.getMe);
router.patch(
  '/password',
  authenticate,
  authIpRateLimiter,
  validateRequest(changePasswordSchema),
  AuthController.changePassword
);
router.post(
  '/forgot-password',
  authIpRateLimiter,
  authAccountRateLimiter,
  validateRequest(forgotPasswordSchema),
  AuthController.forgotPassword
);
router.post(
  '/reset-password',
  authIpRateLimiter,
  validateRequest(resetPasswordSchema),
  AuthController.resetPassword
);
router.post(
  '/verify-email',
  authIpRateLimiter,
  validateRequest(verifyEmailSchema),
  AuthController.verifyEmail
);
router.post(
  '/resend-verification',
  optionalAuthenticate,
  authIpRateLimiter,
  authAccountRateLimiter,
  validateRequest(resendVerificationSchema),
  AuthController.resendVerification
);

export default router;
