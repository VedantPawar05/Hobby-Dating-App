import crypto from 'node:crypto';
import { env } from '../config/env.js';

export const MAX_PROFILE_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_IMAGE_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

/**
 * Detects actual image format from binary magic bytes rather than trusting filename or header alone.
 *
 * @param {Buffer} buffer
 * @returns {'image/jpeg'|'image/png'|'image/webp'|null}
 */
export const detectImageMimeFromBytes = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
};

/**
 * Validates uploaded profile image size, declared MIME type, and actual binary magic bytes.
 *
 * @param {{ buffer?: Buffer, mimetype?: string, originalname?: string }} file
 */
export const validateImageFile = (file) => {
  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    const error = new Error('Please upload a non-empty profile image file');
    error.statusCode = 400;
    throw error;
  }

  if (file.buffer.length > MAX_PROFILE_IMAGE_BYTES) {
    const error = new Error('Profile image must be 5 MB or smaller');
    error.statusCode = 400;
    throw error;
  }

  const declaredMime = String(file.mimetype || '').toLowerCase().trim();
  const normalizedDeclared = declaredMime === 'image/jpg' ? 'image/jpeg' : declaredMime;
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(normalizedDeclared)) {
    const error = new Error('Only JPEG, PNG, and WebP profile images are allowed');
    error.statusCode = 400;
    throw error;
  }

  const detectedMime = detectImageMimeFromBytes(file.buffer);
  if (!detectedMime || detectedMime !== normalizedDeclared) {
    const error = new Error('Invalid or corrupted image file content');
    error.statusCode = 400;
    throw error;
  }

  return detectedMime;
};

const createCloudinarySignature = (params, apiSecret) => {
  const serialized = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');

  return crypto
    .createHash('sha1')
    .update(`${serialized}${apiSecret}`)
    .digest('hex');
};

export class StorageService {
  /**
   * Validates and uploads a user's profile image to external object storage (Cloudinary).
   * Never stores binary files in MongoDB.
   *
   * @param {{ buffer: Buffer, mimetype: string, originalname?: string }} file
   * @param {string} userId
   * @returns {Promise<{ url: string, publicId: string, mimeType: string }>}
   */
  static async uploadProfileImage(file, userId) {
    const verifiedMime = validateImageFile(file);

    const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim();
    const apiKey = env.CLOUDINARY_API_KEY?.trim();
    const apiSecret = env.CLOUDINARY_API_SECRET?.trim();
    const folder = (env.CLOUDINARY_UPLOAD_FOLDER || 'hobby-dating/profiles').trim();

    if (!cloudName || !apiKey || !apiSecret) {
      const error = new Error(
        'Profile photo upload storage is not configured. Contact support or set Cloudinary credentials.'
      );
      error.statusCode = 503;
      throw error;
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const safeUserId = String(userId).replace(/[^a-zA-Z0-9_-]/g, '');
    const publicId = `avatar_${safeUserId}_${timestamp}_${crypto.randomBytes(4).toString('hex')}`;

    const signature = createCloudinarySignature(
      {
        folder,
        public_id: publicId,
        timestamp,
      },
      apiSecret
    );

    const extension =
      verifiedMime === 'image/png' ? 'png' : verifiedMime === 'image/webp' ? 'webp' : 'jpg';
    const formData = new FormData();
    formData.append(
      'file',
      new Blob([file.buffer], { type: verifiedMime }),
      `profile.${extension}`
    );
    formData.append('api_key', apiKey);
    formData.append('timestamp', String(timestamp));
    formData.append('folder', folder);
    formData.append('public_id', publicId);
    formData.append('signature', signature);

    let response;
    try {
      response = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
        {
          method: 'POST',
          body: formData,
        }
      );
    } catch (networkError) {
      const error = new Error('Failed to reach external image storage provider');
      error.statusCode = 502;
      error.cause = networkError;
      throw error;
    }

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok || !payload?.secure_url) {
      const upstreamMsg = payload?.error?.message || 'External image upload failed';
      const error = new Error(upstreamMsg);
      error.statusCode = 502;
      throw error;
    }

    return {
      url: payload.secure_url,
      publicId: payload.public_id || `${folder}/${publicId}`,
      mimeType: verifiedMime,
    };
  }

  /**
   * Validates and uploads an event community photo to Cloudinary.
   * Reuses validateImageFile (magic bytes + 5MB limit) and never stores binaries in MongoDB.
   */
  static async uploadEventPhoto(file, eventId, userId) {
    const verifiedMime = validateImageFile(file);

    const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim();
    const apiKey = env.CLOUDINARY_API_KEY?.trim();
    const apiSecret = env.CLOUDINARY_API_SECRET?.trim();
    const baseFolder = (env.CLOUDINARY_UPLOAD_FOLDER || 'hobby-dating/profiles').trim();
    const safeEventId = String(eventId).replace(/[^a-zA-Z0-9_-]/g, '');
    const safeUserId = String(userId).replace(/[^a-zA-Z0-9_-]/g, '');
    const folder = `${baseFolder.replace(/\/profiles$/, '')}/events/${safeEventId}`;

    if (!cloudName || !apiKey || !apiSecret) {
      const error = new Error(
        'Event photo upload storage is not configured. Contact support or set Cloudinary credentials.'
      );
      error.statusCode = 503;
      throw error;
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const publicId = `event_${safeEventId}_${safeUserId}_${timestamp}_${crypto.randomBytes(4).toString('hex')}`;

    const signature = createCloudinarySignature(
      {
        folder,
        public_id: publicId,
        timestamp,
      },
      apiSecret
    );

    const extension =
      verifiedMime === 'image/png' ? 'png' : verifiedMime === 'image/webp' ? 'webp' : 'jpg';
    const formData = new FormData();
    formData.append(
      'file',
      new Blob([file.buffer], { type: verifiedMime }),
      `event-photo.${extension}`
    );
    formData.append('api_key', apiKey);
    formData.append('timestamp', String(timestamp));
    formData.append('folder', folder);
    formData.append('public_id', publicId);
    formData.append('signature', signature);

    let response;
    try {
      response = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
        {
          method: 'POST',
          body: formData,
        }
      );
    } catch (networkError) {
      const error = new Error('Failed to reach external image storage provider');
      error.statusCode = 502;
      error.cause = networkError;
      throw error;
    }

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok || !payload?.secure_url) {
      const upstreamMsg = payload?.error?.message || 'External image upload failed';
      const error = new Error(upstreamMsg);
      error.statusCode = 502;
      throw error;
    }

    return {
      url: payload.secure_url,
      publicId: payload.public_id || `${folder}/${publicId}`,
      mimeType: verifiedMime,
    };
  }
}

export default StorageService;
