import { SupportService } from '../services/support.service.js';
import { ApiResponse } from '../utils/api-response.js';

export class SupportController {
  static async createCallbackRequest(req, res, next) {
    try {
      const callbackRequest = await SupportService.createCallbackRequest(req.body, {
        userId: req.user?._id || null,
        ipAddress: req.ip || null,
      });

      return ApiResponse.success(res, {
        statusCode: 201,
        message: 'Callback request received. Our support team will contact you soon.',
        data: { callbackRequest },
      });
    } catch (error) {
      next(error);
    }
  }
}

export default SupportController;
