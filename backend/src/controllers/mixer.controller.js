import { MixerService } from '../services/mixer.service.js';
import { ApiResponse } from '../utils/api-response.js';

export class MixerController {
  static async getAvailability(req, res, next) {
    try {
      const result = await MixerService.getMixerAvailability(
        req.params.eventId,
        req.user._id
      );

      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Mixer availability retrieved successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getAttendees(req, res, next) {
    try {
      const result = await MixerService.getEligibleAttendees(
        req.params.eventId,
        req.user._id,
        req.query
      );

      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Eligible mixer attendees retrieved successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async createTag(req, res, next) {
    try {
      const result = await MixerService.createPrivateTag(
        req.params.eventId,
        req.user._id,
        req.body.toUserId
      );

      return ApiResponse.success(res, {
        statusCode: 201,
        message: result.matched
          ? 'Mutual match unlocked! You both tagged each other.'
          : 'Attendee tagged privately',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getMyMatches(req, res, next) {
    try {
      const result = await MixerService.getMyMatches(req.user._id, req.query);

      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Mutual matches retrieved successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getMatchById(req, res, next) {
    try {
      const result = await MixerService.getMatchById(req.params.matchId, req.user._id);

      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Match details retrieved successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getConnectionRequests(req, res, next) {
    try {
      const result = await MixerService.getConnectionRequests(req.params.eventId, req.user._id);
      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Connection requests retrieved successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async sendConnectionRequest(req, res, next) {
    try {
      const result = await MixerService.sendConnectionRequest(
        req.params.eventId,
        req.user._id,
        req.body
      );
      return ApiResponse.success(res, {
        statusCode: 201,
        message: 'Connection request sent',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async respondToConnectionRequest(req, res, next) {
    try {
      const result = await MixerService.respondToConnectionRequest(
        req.params.requestId,
        req.user._id,
        req.body
      );
      return ApiResponse.success(res, {
        statusCode: 200,
        message: `Connection request ${req.body.action}ed`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getDiscussionMessages(req, res, next) {
    try {
      const result = await MixerService.getEventDiscussionMessages(
        req.params.eventId,
        req.user._id,
        req.query
      );
      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Event discussion messages retrieved successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async postDiscussionMessage(req, res, next) {
    try {
      const result = await MixerService.postEventDiscussionMessage(
        req.params.eventId,
        req.user._id,
        req.body
      );
      return ApiResponse.success(res, {
        statusCode: 201,
        message: 'Message posted to event discussion',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async deleteDiscussionMessage(req, res, next) {
    try {
      const result = await MixerService.deleteEventDiscussionMessage(
        req.params.eventId,
        req.params.messageId,
        req.user
      );
      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Discussion message deleted',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getEventPhotos(req, res, next) {
    try {
      const result = await MixerService.getEventPhotos(
        req.params.eventId,
        req.user._id,
        req.query
      );
      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Event photos retrieved successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async uploadEventPhoto(req, res, next) {
    try {
      const caption = typeof req.body?.caption === 'string' ? req.body.caption.trim() : '';
      const result = await MixerService.uploadEventPhoto(
        req.params.eventId,
        req.user._id,
        req.file,
        { caption }
      );
      return ApiResponse.success(res, {
        statusCode: 201,
        message: 'Event photo uploaded successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async deleteEventPhoto(req, res, next) {
    try {
      const result = await MixerService.deleteEventPhoto(
        req.params.eventId,
        req.params.photoId,
        req.user
      );
      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Event photo removed',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

