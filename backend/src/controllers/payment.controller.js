import { PaymentService } from '../services/payment.service.js';
import { ApiResponse } from '../utils/api-response.js';

export class PaymentController {
  /**
   * Returns current server payment gateway capabilities and simulation flags.
   */
  static async getPaymentConfig(req, res, next) {
    try {
      const capabilities = PaymentService.getPaymentCapabilities();

      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Payment capabilities retrieved successfully',
        data: capabilities,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Initiates or reuses a simulated payment order for a pending-payment booking.
   */
  static async initiateBookingPayment(req, res, next) {
    try {
      const idempotencyKey =
        req.body?.idempotencyKey || req.headers['x-idempotency-key'] || null;

      const result = await PaymentService.initiateBookingPayment(
        req.user._id,
        req.params.bookingId,
        { idempotencyKey }
      );

      return ApiResponse.success(res, {
        statusCode: result.idempotent ? 200 : 201,
        message: result.idempotent
          ? 'Existing pending simulated payment order retrieved'
          : 'Simulated payment order initiated',
        data: {
          transaction: result.transaction,
          booking: result.booking,
          requiresPayment: result.requiresPayment,
          idempotent: result.idempotent,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Processes a simulated dummy payment transition on the backend (success, failure, or cancel).
   * Strictly validates ownership and payment status server-side.
   */
  static async processDummyPayment(req, res, next) {
    try {
      const result = await PaymentService.processDummyPayment(
        req.user._id,
        req.params.transactionId,
        req.body
      );

      return ApiResponse.success(res, {
        statusCode: 200,
        message: result.idempotent
          ? `Payment transaction already processed (${result.transaction.status})`
          : `Simulated payment ${result.transaction.status}`,
        data: {
          transaction: result.transaction,
          booking: result.booking,
          idempotent: result.idempotent,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Lists the authenticated user's payment and simulated refund transactions.
   */
  static async getMyTransactions(req, res, next) {
    try {
      const result = await PaymentService.getMyTransactions(req.user._id, req.query);

      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Payment transactions retrieved successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieves details of a single payment transaction owned by the user (or admin).
   */
  static async getTransactionById(req, res, next) {
    try {
      const transaction = await PaymentService.getTransactionById(
        req.params.transactionId,
        req.user
      );

      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Payment transaction retrieved successfully',
        data: { transaction },
      });
    } catch (error) {
      next(error);
    }
  }
}

export default PaymentController;
