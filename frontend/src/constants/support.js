const rawSupportEmail = (process.env.NEXT_PUBLIC_SUPPORT_EMAIL || '').trim();
const rawSupportPhone = (process.env.NEXT_PUBLIC_SUPPORT_PHONE || '').trim();

export const SUPPORT_CONTACT = {
  email: rawSupportEmail || null,
  emailHref: rawSupportEmail
    ? `mailto:${rawSupportEmail}?subject=${encodeURIComponent('VibeMeet Support Inquiry')}`
    : null,
  isEmailConfigured: Boolean(rawSupportEmail),

  phoneDisplay: rawSupportPhone || null,
  phoneHref: rawSupportPhone ? `tel:${rawSupportPhone.replace(/[^\d+]/g, '')}` : null,
  isPhoneConfigured: Boolean(rawSupportPhone),
};

export const SUPPORT_TOPICS = ['Booking', 'Payment', 'Account / Login', 'QR / Mixer'];

export function normalizeIndianPhone(rawValue) {
  const digits = String(rawValue || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidIndianPhone(rawValue) {
  const cleaned = String(rawValue || '').trim();
  if (!cleaned || !/^[+\d\s().-]+$/.test(cleaned)) {
    return false;
  }
  return /^[6-9]\d{9}$/.test(normalizeIndianPhone(cleaned));
}
