import crypto from 'node:crypto';
import {
  PAYMENT_PROVIDERS,
  PAYMENT_STATUSES,
  DUMMY_PAYMENT_OUTCOMES,
  DEFAULT_PAYMENT_CURRENCY,
} from '../../constants/payment.constants.js';

/**
 * Simulated payment provider for local/staging development before integrating Razorpay.
 * Generates deterministic-prefixed dummy references on the server and never contacts external gateways.
 */
export class DummyPaymentProvider {
  constructor() {
    this.providerName = PAYMENT_PROVIDERS.DUMMY;
    this.isSimulated = true;
  }

  /**
   * Simulates creating a payment order/intent prior to checkout completion.
   */
  async createOrder({ amount, currency = DEFAULT_PAYMENT_CURRENCY, bookingId, userId, eventId }) {
    const orderSuffix = crypto.randomBytes(8).toString('hex');
    return {
      provider: this.providerName,
      isSimulated: this.isSimulated,
      providerOrderId: `dummy_order_${orderSuffix}`,
      amount: Number(amount),
      currency,
      metadata: {
        simulationNotice: 'Simulated dummy payment order — no real funds charged',
        bookingId: bookingId?.toString(),
        userId: userId?.toString(),
        eventId: eventId?.toString(),
      },
    };
  }

  /**
   * Executes a server-side simulated payment transition based strictly on the requested simulation outcome.
   */
  async processPayment({ transaction, outcome, reason = '' }) {
    const now = new Date();

    if (outcome === DUMMY_PAYMENT_OUTCOMES.SUCCESS) {
      return {
        status: PAYMENT_STATUSES.SUCCEEDED,
        providerPaymentId: `dummy_pay_${crypto.randomBytes(8).toString('hex')}`,
        failureReason: null,
        paidAt: now,
        metadata: {
          ...(transaction?.metadata || {}),
          simulatedOutcome: DUMMY_PAYMENT_OUTCOMES.SUCCESS,
          processedAt: now.toISOString(),
          isSimulated: true,
        },
      };
    }

    if (outcome === DUMMY_PAYMENT_OUTCOMES.FAILURE) {
      return {
        status: PAYMENT_STATUSES.FAILED,
        providerPaymentId: null,
        failureReason: reason?.trim() || 'Simulated payment failure (dummy card declined)',
        paidAt: null,
        metadata: {
          ...(transaction?.metadata || {}),
          simulatedOutcome: DUMMY_PAYMENT_OUTCOMES.FAILURE,
          processedAt: now.toISOString(),
          isSimulated: true,
        },
      };
    }

    if (outcome === DUMMY_PAYMENT_OUTCOMES.CANCEL) {
      return {
        status: PAYMENT_STATUSES.CANCELLED,
        providerPaymentId: null,
        failureReason: reason?.trim() || 'Simulated payment cancelled by attendee',
        paidAt: null,
        metadata: {
          ...(transaction?.metadata || {}),
          simulatedOutcome: DUMMY_PAYMENT_OUTCOMES.CANCEL,
          processedAt: now.toISOString(),
          isSimulated: true,
        },
      };
    }

    const error = new Error(`Unsupported dummy payment outcome: ${outcome}`);
    error.statusCode = 400;
    throw error;
  }

  /**
   * Simulates an idempotent full/partial refund against a previously captured dummy payment.
   */
  async refundPayment({ transaction, amount, reason = 'Eligible booking cancellation' }) {
    const now = new Date();
    const refundAmount = Number(amount ?? transaction.amount ?? 0);

    return {
      status: PAYMENT_STATUSES.REFUNDED,
      providerRefundId: `dummy_rfnd_${crypto.randomBytes(8).toString('hex')}`,
      refundAmount,
      refundedAt: now,
      metadata: {
        ...(transaction?.metadata || {}),
        simulatedRefundReason: reason,
        refundedAt: now.toISOString(),
        isSimulated: true,
      },
    };
  }
}

export default DummyPaymentProvider;
