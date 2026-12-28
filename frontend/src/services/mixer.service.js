import api from './api.js';

export const mixerService = {
  /**
   * Checks attendee eligibility and 24-hour window timing for an event's mixer.
   */
  async getMixerAvailability(eventId) {
    return api.get(`/mixer/${eventId}/availability`);
  },

  /**
   * Retrieves eligible QR-verified attendees for an active mixer window.
   */
  async getMixerAttendees(eventId, params = {}) {
    return api.get(`/mixer/${eventId}`, { params });
  },

  /**
   * Sends a private one-way tag toward another verified attendee of the same event.
   */
  async tagAttendee(eventId, toUserId) {
    return api.post(`/mixer/${eventId}/tags`, { toUserId });
  },

  /**
   * Retrieves authenticated user's mutual matches (optionally filtered by eventId).
   */
  async getMyMatches(params = {}) {
    return api.get('/mixer/matches', { params });
  },

  /**
   * Retrieves details for a specific mutual match the user participates in.
   */
  async getMatchById(matchId) {
    return api.get(`/mixer/matches/${matchId}`);
  },

  /**
   * Lists incoming and outgoing connection requests for an event.
   */
  async getConnectionRequests(eventId) {
    return api.get(`/mixer/${eventId}/connections`);
  },

  /**
   * Sends an explicit connection request to another verified attendee.
   */
  async sendConnectionRequest(eventId, toUserId, note = '') {
    return api.post(`/mixer/${eventId}/connections`, { toUserId, note });
  },

  /**
   * Accepts, rejects, or cancels a connection request.
   */
  async respondToConnectionRequest(requestId, action) {
    return api.patch(`/mixer/connections/${requestId}`, { action });
  },

  /**
   * Retrieves event-specific group discussion messages.
   */
  async getDiscussionMessages(eventId, params = {}) {
    return api.get(`/mixer/${eventId}/discussions`, { params });
  },

  /**
   * Posts a new message to the event discussion space.
   */
  async postDiscussionMessage(eventId, content) {
    return api.post(`/mixer/${eventId}/discussions`, { content });
  },

  /**
   * Soft-deletes a discussion message.
   */
  async deleteDiscussionMessage(eventId, messageId) {
    return api.delete(`/mixer/${eventId}/discussions/${messageId}`);
  },

  /**
   * Retrieves shared event photos.
   */
  async getEventPhotos(eventId, params = {}) {
    return api.get(`/mixer/${eventId}/photos`, { params });
  },

  /**
   * Uploads an event photo (multipart/form-data).
   */
  async uploadEventPhoto(eventId, formData) {
    return api.post(`/mixer/${eventId}/photos`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  /**
   * Removes an event photo.
   */
  async deleteEventPhoto(eventId, photoId) {
    return api.delete(`/mixer/${eventId}/photos/${photoId}`);
  },
};

export default mixerService;
