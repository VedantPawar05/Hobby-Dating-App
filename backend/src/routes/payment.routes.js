import { Router } from 'express';
import { PaymentController } from '../controllers/payment.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { bookingRateLimiter } from '../middlewares/rate-limit.middleware.js';
import {
  validateRequest,
  validateQuery,
  validateObjectId,
} from '../middlewares/validate.middleware.js';
import {
  initiatePaymentSchema,
  processDummyPaymentSchema,
  paymentQuerySchema,
} from '../validators/payment.validator.js';

const router = Router();

// Public/Authenticated: Inspect configured payment capabilities without exposing secrets
router.get('/config', PaymentController.getPaymentConfig);

// User: List personal payment and simulated refund history
router.get(
  '/my-transactions',
  authenticate,
  validateQuery(paymentQuerySchema),
  PaymentController.getMyTransactions
);

// User/Admin: Inspect a single payment transaction
router.get(
  '/:transactionId',
  authenticate,
  validateObjectId('transactionId'),
  PaymentController.getTransactionById
);

// User: Initiate or reuse simulated payment order for a pending paid booking
router.post(
  '/bookings/:bookingId/initiate',
  authenticate,
  bookingRateLimiter,
  validateObjectId('bookingId'),
  validateRequest(initiatePaymentSchema),
  PaymentController.initiateBookingPayment
);

// User: Process simulated payment outcome on the backend ('success' | 'failure' | 'cancel')
router.post(
  '/:transactionId/process',
  authenticate,
  bookingRateLimiter,
  validateObjectId('transactionId'),
  validateRequest(processDummyPaymentSchema),
  PaymentController.processDummyPayment
);

export default router;
