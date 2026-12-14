const rawSupportEmail = (process.env.NEXT_PUBLIC_SUPPORT_EMAIL || '').trim();
const rawSupportPhone = (process.env.NEXT_PUBLIC_SUPPORT_PHONE || '').trim();

const PLACEHOLDER_EMAIL = 'support@vibemeet.example';
const PLACEHOLDER_PHONE = '+1-555-010-0000';

const activeEmail = rawSupportEmail || PLACEHOLDER_EMAIL;
const activePhone = rawSupportPhone || PLACEHOLDER_PHONE;

export const SUPPORT_CONTACT = {
  email: activeEmail,
  emailHref: `mailto:${activeEmail}?subject=${encodeURIComponent('VibeMeet Support Inquiry')}`,
  isEmailConfigured: Boolean(rawSupportEmail),

  phoneDisplay: activePhone,
  phoneHref: `tel:${activePhone.replace(/[^\d+]/g, '')}`,
  isPhoneConfigured: Boolean(rawSupportPhone),
};
