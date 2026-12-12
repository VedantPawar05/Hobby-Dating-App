import api from './api.js';

export const feedbackService = {
  /**
   * Fetches the authenticated user's feedback eligibility and existing feedback for an event.
   */
  async getMyEventFeedbackStatus(eventId) {
    return api.get(`/feedback/events/${eventId}/me`);
  },

  /**
   * Submits post-meetup rating (1-5) and optional written feedback for an attended event.
   */
  async submitEventFeedback(eventId, payload) {
    return api.post(`/feedback/events/${eventId}`, payload);
  },
};

export default feedbackService;
