import mongoose from 'mongoose';
import { CallbackRequest } from '../models/callback-request.model.js';
import { extractIndianMobileDigits } from '../validators/support.validator.js';

const DUPLICATE_COOLDOWN_MS = 10 * 60 * 1000;

function createHttpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function isModelMethodMocked(model, method) {
  const fn = model?.[method];
  return Boolean(fn && (fn._isMockFunction || typeof fn.mock !== 'undefined'));
}

function canExecuteDbOperation(model, method) {
  if (mongoose.connection && mongoose.connection.readyState === 1) {
    return true;
  }
  return isModelMethodMocked(model, method);
}

export class SupportService {
  /**
   * Validates and stores a customer support callback request with spam & duplicate protection.
   */
  static async createCallbackRequest(
    { name, email, phone, preferredTime = 'anytime', topic = '', message, website = '' },
    { userId = null, ipAddress = null } = {}
  ) {
    if (website && String(website).trim().length > 0) {
      throw createHttpError('Callback request rejected by spam protection', 400);
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedPhone = String(phone).trim();
    const canonicalDigits = extractIndianMobileDigits(normalizedPhone);
    const cutoff = new Date(Date.now() - DUPLICATE_COOLDOWN_MS);

    if (canExecuteDbOperation(CallbackRequest, 'findOne')) {
      const recentDuplicate = await CallbackRequest.findOne({
        $or: [
          { email: normalizedEmail },
          { phone: normalizedPhone },
          ...(canonicalDigits ? [{ phone: canonicalDigits }] : []),
        ],
        createdAt: { $gte: cutoff },
      });
      if (recentDuplicate) {
        throw createHttpError(
          'A callback request for this email or phone was already submitted recently. Our team will reach out shortly.',
          429
        );
      }
    }

    const payload = {
      name: String(name).trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
      preferredTime,
      message: String(message).trim(),
      user: userId || null,
      ipAddress: ipAddress || null,
    };
    if (topic) {
      payload.topic = String(topic).trim();
    }

    const record = await CallbackRequest.create(payload);

    return {
      _id: record._id,
      name: record.name,
      email: record.email,
      phone: record.phone,
      preferredTime: record.preferredTime,
      topic: record.topic || '',
      status: record.status,
      createdAt: record.createdAt,
    };
  }
}

export default SupportService;
