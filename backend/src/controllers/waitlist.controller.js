import { WaitlistService } from '../services/waitlist.service.js';
import { ApiResponse } from '../utils/api-response.js';

export class WaitlistController {
  static async getMySubscriptions(req, res, next) {
    try {
      const subscriptions = await WaitlistService.getMySubscriptions(req.user._id);
      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Waitlist subscriptions retrieved successfully',
        data: { subscriptions },
      });
    } catch (error) {
      next(error);
    }
  }

  static async subscribe(req, res, next) {
    try {
      const subscription = await WaitlistService.subscribe(req.user._id, req.body);
      return ApiResponse.success(res, {
        statusCode: 201,
        message: `You will be notified when matching events are published in ${subscription.city}.`,
        data: { subscription },
      });
    } catch (error) {
      next(error);
    }
  }

  static async unsubscribe(req, res, next) {
    try {
      await WaitlistService.unsubscribe(req.user._id, req.params.subscriptionId);
      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Waitlist alert removed successfully',
        data: { removed: true },
      });
    } catch (error) {
      next(error);
    }
  }
}

export default WaitlistController;
