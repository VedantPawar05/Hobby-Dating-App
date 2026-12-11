import { MAX_PROFILE_IMAGE_BYTES } from '../services/storage.service.js';

const MAX_MULTIPART_BODY_BYTES = MAX_PROFILE_IMAGE_BYTES + 512 * 1024; // Allow multipart header overhead
const ALLOWED_FIELD_NAMES = new Set(['photo', 'file']);

const extractBoundary = (contentType = '') => {
  if (typeof contentType !== 'string') return null;
  if (!contentType.toLowerCase().includes('multipart/form-data')) return null;

  const match = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  const boundary = match?.[1] || match?.[2];
  if (!boundary || boundary.length > 200) return null;
  return boundary;
};

const parsePartHeaders = (rawHeaders) => {
  const headers = {};
  const lines = rawHeaders.split(/\r\n/);
  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const val = line.slice(colonIdx + 1).trim();
    headers[key] = val;
  }
  return headers;
};

const extractSingleFileFromMultipart = (bodyBuffer, boundary) => {
  const boundaryMarker = Buffer.from(`--${boundary}`);
  const headerSeparator = Buffer.from('\r\n\r\n');
  const fileParts = [];

  let cursor = bodyBuffer.indexOf(boundaryMarker);
  while (cursor !== -1) {
    const afterBoundary = cursor + boundaryMarker.length;

    // Final boundary "--<boundary>--"
    if (bodyBuffer.subarray(afterBoundary, afterBoundary + 2).toString('latin1') === '--') {
      break;
    }

    // Advance past CRLF following boundary
    const partStart =
      bodyBuffer[afterBoundary] === 0x0d && bodyBuffer[afterBoundary + 1] === 0x0a
        ? afterBoundary + 2
        : afterBoundary;

    const nextBoundaryIdx = bodyBuffer.indexOf(boundaryMarker, partStart);
    if (nextBoundaryIdx === -1) {
      break;
    }

    // Part ends just before "\r\n--<boundary>"
    let partEnd = nextBoundaryIdx;
    if (
      partEnd >= 2 &&
      bodyBuffer[partEnd - 2] === 0x0d &&
      bodyBuffer[partEnd - 1] === 0x0a
    ) {
      partEnd -= 2;
    }

    const partSlice = bodyBuffer.subarray(partStart, partEnd);
    const headerEndIdx = partSlice.indexOf(headerSeparator);
    if (headerEndIdx !== -1) {
      const headerStr = partSlice.subarray(0, headerEndIdx).toString('latin1');
      const headers = parsePartHeaders(headerStr);
      const disposition = headers['content-disposition'] || '';

      const nameMatch = disposition.match(/\bname="([^"]+)"/i);
      const filenameMatch = disposition.match(/\bfilename="([^"]*)"/i);
      const fieldName = nameMatch?.[1];

      if (filenameMatch) {
        if (!fieldName || !ALLOWED_FIELD_NAMES.has(fieldName)) {
          const error = new Error('Unexpected upload field name. Use "photo" or "file".');
          error.statusCode = 400;
          throw error;
        }

        const contentBuffer = partSlice.subarray(headerEndIdx + headerSeparator.length);
        fileParts.push({
          fieldName,
          originalname: filenameMatch[1] || 'upload.bin',
          mimetype: (headers['content-type'] || 'application/octet-stream').split(';')[0].trim(),
          buffer: contentBuffer,
          size: contentBuffer.length,
        });
      }
    }

    cursor = nextBoundaryIdx;
  }

  if (fileParts.length === 0) {
    const error = new Error('No image file found in multipart upload');
    error.statusCode = 400;
    throw error;
  }

  if (fileParts.length > 1) {
    const error = new Error('Only one profile image may be uploaded per request');
    error.statusCode = 400;
    throw error;
  }

  return fileParts[0];
};

/**
 * Lightweight zero-dependency multipart/form-data parser for single profile image uploads.
 * Streams request chunks cleanly, enforces hard byte limits before full buffering,
 * and populates req.file without trusting client headers alone.
 */
export const uploadProfilePhotoMiddleware = (req, res, next) => {
  const boundary = extractBoundary(req.headers['content-type']);
  if (!boundary) {
    const error = new Error('Content-Type must be multipart/form-data with a valid boundary');
    error.statusCode = 400;
    return next(error);
  }

  const declaredLength = Number(req.headers['content-length']);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_MULTIPART_BODY_BYTES) {
    const error = new Error('Uploaded file exceeds maximum allowed size of 5 MB');
    error.statusCode = 413;
    return next(error);
  }

  const chunks = [];
  let totalBytes = 0;
  let aborted = false;

  const cleanup = () => {
    req.off('data', onData);
    req.off('end', onEnd);
    req.off('error', onError);
  };

  const onData = (chunk) => {
    if (aborted) return;
    totalBytes += chunk.length;
    if (totalBytes > MAX_MULTIPART_BODY_BYTES) {
      aborted = true;
      cleanup();
      req.resume(); // Drain safely without buffering oversized payload
      const error = new Error('Uploaded file exceeds maximum allowed size of 5 MB');
      error.statusCode = 413;
      return next(error);
    }
    chunks.push(chunk);
  };

  const onEnd = () => {
    if (aborted) return;
    cleanup();
    try {
      const bodyBuffer = Buffer.concat(chunks, totalBytes);
      req.file = extractSingleFileFromMultipart(bodyBuffer, boundary);
      return next();
    } catch (error) {
      return next(error);
    }
  };

  const onError = (err) => {
    if (aborted) return;
    aborted = true;
    cleanup();
    const error = new Error(err?.message || 'Failed to read upload stream');
    error.statusCode = 400;
    return next(error);
  };

  req.on('data', onData);
  req.on('end', onEnd);
  req.on('error', onError);
};

export default uploadProfilePhotoMiddleware;
