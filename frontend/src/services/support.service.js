import api from './api.js';

export const supportService = {
  /**
   * Submits a customer support callback request with validation and rate limiting.
   */
  async requestCallback(payload) {
    return api.post('/support/callbacks', payload);
  },
};

export default supportService;
