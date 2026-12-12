import { FeedbackService } from '../services/feedback.service.js';
import { ApiResponse } from '../utils/api-response.js';

export class FeedbackController {
  /**
   * Submits post-event feedback for the authenticated checked-in attendee.
   */
  static async submitFeedback(req, res, next) {
    try {
      const feedback = await FeedbackService.submitFeedback(
        req.user._id,
        req.params.eventId,
        req.body
      );

      return ApiResponse.success(res, {
        statusCode: 201,
        message: 'Thank you for sharing your post-meetup feedback!',
        data: { feedback },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieves the authenticated user's feedback eligibility and own submission for an event.
   */
  static async getMyFeedbackStatus(req, res, next) {
    try {
      const status = await FeedbackService.getMyEventFeedbackStatus(
        req.user._id,
        req.params.eventId
      );

      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Feedback status retrieved successfully',
        data: status,
      });
    } catch (error) {
      next(error);
    }
  }
}

export default FeedbackController;
