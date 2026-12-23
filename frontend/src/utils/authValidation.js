export const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export const STRICT_EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

/**
 * Checks whether an email address is syntactically valid (rejects incomplete domains like tester@gmail).
 */
export function isValidEmail(value = '') {
  const trimmed = String(value || '').trim();
  if (!trimmed || trimmed.length > 150 || trimmed.includes('..')) {
    return false;
  }
  return STRICT_EMAIL_REGEX.test(trimmed);
}

/**
 * Validates an email address and returns an error string or '' when valid.
 */
export function validateEmail(value = '', emptyMessage = 'Email address is required.') {
  const trimmed = String(value || '').trim();
  if (!trimmed) return emptyMessage;
  if (!isValidEmail(trimmed)) {
    return 'Please enter a valid email address (e.g., name@example.com).';
  }
  return '';
}

/**
 * Normalizes backend validation / API error payloads into field-level and banner messages.
 */
export function extractApiFieldErrors(err, fallbackMessage = 'Request failed. Please try again.') {
  const fieldErrors = {};
  if (Array.isArray(err?.errors)) {
    for (const item of err.errors) {
      if (item?.field && item?.message && !fieldErrors[item.field]) {
        fieldErrors[item.field] = item.message;
      }
    }
  }

  const hasFieldErrors = Object.keys(fieldErrors).length > 0;
  const firstArrayMessage = Array.isArray(err?.errors)
    ? err.errors.find((item) => item?.message)?.message
    : '';

  return {
    fieldErrors,
    bannerMessage: hasFieldErrors
      ? 'Please review the highlighted fields below before continuing.'
      : firstArrayMessage || err?.message || fallbackMessage,
  };
}

export const PASSWORD_REQUIREMENTS = [
  {
    id: 'length',
    label: '8–128 characters',
    test: (pw) => pw.length >= PASSWORD_MIN_LENGTH && pw.length <= PASSWORD_MAX_LENGTH,
  },
  {
    id: 'uppercase',
    label: '1 uppercase letter (A–Z)',
    test: (pw) => /[A-Z]/.test(pw),
  },
  {
    id: 'lowercase',
    label: '1 lowercase letter (a–z)',
    test: (pw) => /[a-z]/.test(pw),
  },
  {
    id: 'number',
    label: '1 number (0–9)',
    test: (pw) => /\d/.test(pw),
  },
];

/**
 * Validates password against backend strongPasswordSchema rules.
 * Returns an error string or '' when valid.
 */
export function validatePassword(password = '') {
  if (!password || password.length < PASSWORD_MIN_LENGTH) {
    return 'Password must be at least 8 characters.';
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return 'Password cannot exceed 128 characters.';
  }
  if (!PASSWORD_COMPLEXITY_REGEX.test(password)) {
    return 'Password must contain at least one uppercase letter, one lowercase letter, and one number.';
  }
  return '';
}

/**
 * Returns the number of days in a given calendar month (1-12) and year, accounting for leap years.
 */
export function getDaysInMonth(year, month) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return 0;
  }
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Parses a YYYY-MM-DD string into { day, month, year } padded strings, or empty strings.
 */
export function parseDobIso(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || '').trim());
  if (!match) {
    return { day: '', month: '', year: '' };
  }
  return {
    year: match[1],
    month: match[2],
    day: match[3],
  };
}

/**
 * Formats valid { day, month, year } segments into YYYY-MM-DD.
 */
export function formatDobIso({ day, month, year }) {
  const d = String(day || '').padStart(2, '0');
  const m = String(month || '').padStart(2, '0');
  const y = String(year || '').padStart(4, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Validates segmented DD / MM / YYYY date-of-birth inputs, including calendar validity,
 * leap years, future dates, and the 18+ age boundary.
 */
export function validateDateOfBirthParts({ day, month, year }, referenceDate = new Date()) {
  const dStr = String(day || '').trim();
  const mStr = String(month || '').trim();
  const yStr = String(year || '').trim();

  if (!dStr && !mStr && !yStr) {
    return { error: 'Date of birth is required.', isUnderage: false, isFuture: false, isPartial: false };
  }

  if (!dStr || !mStr || yStr.length < 4) {
    return {
      error: 'Please enter your full date of birth (DD/MM/YYYY).',
      isUnderage: false,
      isFuture: false,
      isPartial: true,
    };
  }

  const d = Number(dStr);
  const m = Number(mStr);
  const y = Number(yStr);

  if (!Number.isInteger(y) || y < 1900 || y > 9999) {
    return { error: 'Please enter a valid 4-digit birth year.', isUnderage: false, isFuture: false, isPartial: false };
  }

  if (!Number.isInteger(m) || m < 1 || m > 12) {
    return { error: 'Please enter a valid month (01–12).', isUnderage: false, isFuture: false, isPartial: false };
  }

  const maxDay = getDaysInMonth(y, m);
  if (!Number.isInteger(d) || d < 1 || d > maxDay) {
    return {
      error: 'Please enter a valid calendar date (DD/MM/YYYY).',
      isUnderage: false,
      isFuture: false,
      isPartial: false,
    };
  }

  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1;
  const refDay = referenceDate.getDate();

  const isFuture =
    y > refYear || (y === refYear && (m > refMonth || (m === refMonth && d > refDay)));
  if (isFuture) {
    return {
      error: 'Date of birth cannot be in the future.',
      isUnderage: false,
      isFuture: true,
      isPartial: false,
    };
  }

  const cutoffYear = refYear - 18;
  const isAdult =
    y < cutoffYear ||
    (y === cutoffYear && (m < refMonth || (m === refMonth && d <= refDay)));

  if (!isAdult) {
    return {
      error: 'You must be at least 18 years old to register.',
      isUnderage: true,
      isFuture: false,
      isPartial: false,
    };
  }

  return { error: '', isUnderage: false, isFuture: false, isPartial: false };
}

/**
 * Validates dateOfBirth string (YYYY-MM-DD) accurately against the 18+ age boundary
 * using calendar components to avoid UTC vs local timezone off-by-one drift.
 */
export function validateDateOfBirth(value, referenceDate = new Date()) {
  if (!value || !String(value).trim()) {
    return { error: 'Date of birth is required.', isUnderage: false, isFuture: false };
  }

  const trimmed = String(value).trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);

  let year;
  let month;
  let day;

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
    const maxDay = getDaysInMonth(year, month);
    if (month < 1 || month > 12 || day < 1 || day > maxDay) {
      return { error: 'Please enter a valid calendar date (DD/MM/YYYY).', isUnderage: false, isFuture: false };
    }
  } else {
    const parsed = new Date(trimmed);
    if (isNaN(parsed.getTime())) {
      return { error: 'Please enter a valid calendar date (DD/MM/YYYY).', isUnderage: false, isFuture: false };
    }
    year = parsed.getUTCFullYear();
    month = parsed.getUTCMonth() + 1;
    day = parsed.getUTCDate();
  }

  const result = validateDateOfBirthParts(
    {
      day: String(day).padStart(2, '0'),
      month: String(month).padStart(2, '0'),
      year: String(year).padStart(4, '0'),
    },
    referenceDate
  );
  return { error: result.error, isUnderage: result.isUnderage, isFuture: result.isFuture };
}
