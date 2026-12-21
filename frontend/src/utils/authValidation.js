export const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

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
 * Validates dateOfBirth string (YYYY-MM-DD) accurately against the 18+ age boundary
 * using calendar components to avoid UTC vs local timezone off-by-one drift.
 */
export function validateDateOfBirth(value, referenceDate = new Date()) {
  if (!value || !String(value).trim()) {
    return { error: 'Date of birth is required.', isUnderage: false };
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
    const checkDate = new Date(Date.UTC(year, month - 1, day));
    if (
      isNaN(checkDate.getTime()) ||
      checkDate.getUTCFullYear() !== year ||
      checkDate.getUTCMonth() + 1 !== month ||
      checkDate.getUTCDate() !== day
    ) {
      return { error: 'Invalid date format.', isUnderage: false };
    }
  } else {
    const parsed = new Date(trimmed);
    if (isNaN(parsed.getTime())) {
      return { error: 'Invalid date format.', isUnderage: false };
    }
    year = parsed.getUTCFullYear();
    month = parsed.getUTCMonth() + 1;
    day = parsed.getUTCDate();
  }

  const cutoffYear = referenceDate.getFullYear() - 18;
  const cutoffMonth = referenceDate.getMonth() + 1;
  const cutoffDay = referenceDate.getDate();

  const isAdult =
    year < cutoffYear ||
    (year === cutoffYear &&
      (month < cutoffMonth || (month === cutoffMonth && day <= cutoffDay)));

  if (!isAdult) {
    return { error: 'You must be at least 18 years old.', isUnderage: true };
  }

  return { error: '', isUnderage: false };
}
