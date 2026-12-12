import api from './api.js';

function cleanParams(params = {}) {
  const cleaned = {};
  Object.keys(params).forEach((key) => {
    if (params[key] !== '' && params[key] !== null && params[key] !== undefined) {
      cleaned[key] = params[key];
    }
  });
  return cleaned;
}

export const paymentService = {
  /**
   * Retrieves server payment capabilities (whether a live gateway is configured).
   */
  async getConfig() {
    return api.get('/payments/config');
  },

  /**
   * Initiates or reuses a pending payment order for a pending_payment booking.
   */
  async initiateBookingPayment(bookingId, idempotencyKey = null) {
    const payload = idempotencyKey ? { idempotencyKey } : {};
    const config = idempotencyKey
      ? { headers: { 'x-idempotency-key': idempotencyKey } }
      : undefined;
    return api.post(`/payments/bookings/${bookingId}/initiate`, payload, config);
  },

  /**
   * Cancels a pending payment transaction on the backend and releases reserved capacity.
   * Never simulates payment confirmation from the client.
   */
  async cancelPendingPayment(transactionId, reason = 'Checkout cancelled by attendee') {
    return api.post(`/payments/${transactionId}/process`, {
      outcome: 'cancel',
      reason,
    });
  },

  /**
   * Records a payment failure transition on the backend and releases reserved capacity.
   */
  async failPendingPayment(transactionId, reason = 'Payment could not be completed') {
    return api.post(`/payments/${transactionId}/process`, {
      outcome: 'failure',
      reason,
    });
  },

  /**
   * Lists the authenticated user's payment and refund transactions.
   */
  async getMyTransactions(params = {}) {
    return api.get('/payments/my-transactions', { params: cleanParams(params) });
  },

  /**
   * Fetches details for a single payment transaction owned by the user.
   */
  async getTransactionById(transactionId) {
    return api.get(`/payments/${transactionId}`);
  },
};

export default paymentService;
