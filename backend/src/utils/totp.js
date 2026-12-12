import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { env } from '../config/env.js';
import {
  ADMIN_TOTP_STEP_SECONDS,
  ADMIN_TOTP_WINDOW_STEPS,
  ADMIN_RECOVERY_CODE_COUNT,
} from '../constants/admin.constants.js';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * Encodes a Buffer into an unpadded uppercase RFC 4648 Base32 string.
 * @param {Buffer} buffer
 * @returns {string}
 */
export function encodeBase32(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

/**
 * Decodes an RFC 4648 Base32 string into a Buffer.
 * @param {string} base32
 * @returns {Buffer}
 */
export function decodeBase32(base32) {
  const cleaned = String(base32 || '')
    .toUpperCase()
    .replace(/=+$/g, '')
    .replace(/\s+/g, '');

  let bits = 0;
  let value = 0;
  const bytes = [];

  for (const char of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) {
      throw new Error('Invalid Base32 TOTP secret character');
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

/**
 * Generates a 160-bit cryptographically random Base32 TOTP secret.
 * @returns {string}
 */
export function generateTotpSecret() {
  return encodeBase32(crypto.randomBytes(20));
}

/**
 * Computes a 6-digit RFC 6238 TOTP code for a given Base32 secret and timestamp.
 */
export function generateTotpCode(
  base32Secret,
  { timestampMs = Date.now(), stepSeconds = ADMIN_TOTP_STEP_SECONDS, digits = 6 } = {}
) {
  const key = decodeBase32(base32Secret);
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = binary % 10 ** digits;
  return String(otp).padStart(digits, '0');
}

/**
 * Verifies a user-supplied 6-digit TOTP code with configurable drift window and replay protection.
 */
export function verifyTotpCode(
  base32Secret,
  rawCode,
  {
    timestampMs = Date.now(),
    stepSeconds = ADMIN_TOTP_STEP_SECONDS,
    window = ADMIN_TOTP_WINDOW_STEPS,
    lastUsedStep = null,
  } = {}
) {
  const normalizedCode = String(rawCode || '').replace(/\s+/g, '').trim();
  if (!/^\d{6}$/.test(normalizedCode)) {
    return { valid: false, reason: 'format' };
  }

  const currentStep = Math.floor(timestampMs / 1000 / stepSeconds);
  const inputBuf = Buffer.from(normalizedCode, 'utf8');

  for (let offset = -window; offset <= window; offset += 1) {
    const step = currentStep + offset;
    if (step < 0) continue;

    const expected = generateTotpCode(base32Secret, {
      timestampMs: step * stepSeconds * 1000,
      stepSeconds,
    });
    const expectedBuf = Buffer.from(expected, 'utf8');

    if (
      expectedBuf.length === inputBuf.length &&
      crypto.timingSafeEqual(expectedBuf, inputBuf)
    ) {
      if (typeof lastUsedStep === 'number' && step <= lastUsedStep) {
        return { valid: false, reason: 'replayed' };
      }
      return { valid: true, matchedStep: step };
    }
  }

  return { valid: false, reason: 'mismatch' };
}

/**
 * Derives a 256-bit AES key from application secret material to encrypt stored TOTP secrets at rest.
 */
function getTotpEncryptionKey() {
  return crypto
    .createHash('sha256')
    .update(`${env.JWT_SECRET}:admin_totp_aes256_v1`)
    .digest();
}

export function encryptTotpSecret(plaintextSecret) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getTotpEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(String(plaintextSecret), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptTotpSecret(ciphertextPayload) {
  if (!ciphertextPayload || typeof ciphertextPayload !== 'string') {
    throw new Error('Missing encrypted TOTP secret');
  }
  const parts = ciphertextPayload.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted TOTP secret format');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getTotpEncryptionKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function buildOtpAuthUri({ secret, email, issuer = 'VibeMeet' }) {
  const safeIssuer = encodeURIComponent(issuer);
  const safeAccount = encodeURIComponent(String(email || 'admin'));
  return `otpauth://totp/${safeIssuer}:${safeAccount}?secret=${secret}&issuer=${safeIssuer}&algorithm=SHA1&digits=6&period=${ADMIN_TOTP_STEP_SECONDS}`;
}

export async function generateOtpQrDataUrl(otpauthUrl) {
  return QRCode.toDataURL(otpauthUrl, { width: 220, margin: 2 });
}

export function normalizeRecoveryCode(rawCode) {
  return String(rawCode || '')
    .toUpperCase()
    .replace(/[\s-]+/g, '')
    .trim();
}

export function hashRecoveryCode(rawCode) {
  return crypto
    .createHash('sha256')
    .update(normalizeRecoveryCode(rawCode))
    .digest('hex');
}

export function generateRecoveryCodes(count = ADMIN_RECOVERY_CODE_COUNT) {
  const plainCodes = [];
  const hashedRecords = [];

  for (let i = 0; i < count; i += 1) {
    const rawHex = crypto.randomBytes(4).toString('hex').toUpperCase();
    const formatted = `${rawHex.slice(0, 4)}-${rawHex.slice(4, 8)}`;
    plainCodes.push(formatted);
    hashedRecords.push({
      hash: hashRecoveryCode(formatted),
      usedAt: null,
    });
  }

  return { plainCodes, hashedRecords };
}
