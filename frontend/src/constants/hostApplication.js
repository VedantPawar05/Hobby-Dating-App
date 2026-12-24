import { isValidEmail } from '../utils/authValidation.js';

/**
 * Centralized Host / Organizer application status-to-label mapping.
 * Keeps compact pills, headings, and CTAs consistent across Member, Host, and Admin views.
 */
export const HOST_APPLICATION_STATUS_META = {
  pending: {
    compactLabel: 'Host App Pending',
    heading: 'Application Under Review',
    badgeLabel: 'Application Under Review',
    ctaLabel: 'Host App Pending',
  },
  approved: {
    compactLabel: 'Approved Organizer',
    heading: 'You Are Approved to Host!',
    badgeLabel: 'Approved Organizer',
    ctaLabel: 'Organizer Studio',
  },
  rejected: {
    compactLabel: 'Application Not Approved',
    heading: 'Additional Details Needed',
    badgeLabel: 'Application Not Approved',
    ctaLabel: 'Become an Organizer',
  },
  draft: {
    compactLabel: 'Draft Application',
    heading: 'Become an Organizer',
    badgeLabel: 'Draft',
    ctaLabel: 'Become an Organizer',
  },
  none: {
    compactLabel: 'Become an Organizer',
    heading: 'Become an Organizer',
    badgeLabel: 'Not Applied',
    ctaLabel: 'Become an Organizer',
  },
};

export function getHostApplicationMeta(status, userRole = 'user') {
  if (userRole === 'organizer' || userRole === 'admin') {
    return HOST_APPLICATION_STATUS_META.approved;
  }
  const normalized = String(status || '').trim().toLowerCase();
  return HOST_APPLICATION_STATUS_META[normalized] || HOST_APPLICATION_STATUS_META.none;
}

/**
 * Evaluates organizer application fields against backend createOrganizerApplicationSchema rules
 * to power the live review checklist and client-side preflight validation.
 */
export function evaluateOrganizerApplicationChecklist(formData = {}) {
  const organizationName = String(formData.organizationName || '').trim();
  const hostingCity = String(formData.hostingCity || '').trim();
  const contactEmail = String(formData.contactEmail || '').trim();
  const contactPhone = String(formData.contactPhone || '').trim();
  const experience = String(formData.experience || '').trim();
  const reason = String(formData.reason || '').trim();
  const websiteOrSocial = String(formData.websiteOrSocial || '').trim();
  const hobbyCategories = Array.isArray(formData.hobbyCategories) ? formData.hobbyCategories : [];

  const isOrgValid = organizationName.length >= 2 && organizationName.length <= 120;
  const isCityValid = hostingCity.length >= 2 && hostingCity.length <= 100;
  const isEmailValid = isValidEmail(contactEmail);
  const isPhoneValid = /^[+\d\s().-]{7,30}$/.test(contactPhone);
  const isExperienceValid = experience.length >= 20 && experience.length <= 1500;
  const isReasonValid = reason.length >= 20 && reason.length <= 1500;

  let isWebsiteValid = true;
  if (websiteOrSocial) {
    try {
      const parsed = new URL(websiteOrSocial);
      isWebsiteValid = /^https?:$/i.test(parsed.protocol);
    } catch {
      isWebsiteValid = false;
    }
  }

  const requiredItems = [
    { id: 'organizationName', label: 'Host or club name (2+ chars)', completed: isOrgValid },
    { id: 'hostingCity', label: 'Primary hosting city (2+ chars)', completed: isCityValid },
    { id: 'contactEmail', label: 'Valid contact email', completed: isEmailValid },
    { id: 'contactPhone', label: 'Active contact phone (7+ digits)', completed: isPhoneValid },
    {
      id: 'experience',
      label: `Hosting experience (${Math.min(experience.length, 20)}/20 chars min)`,
      completed: isExperienceValid,
    },
    {
      id: 'reason',
      label: `Why VibeMeet? (${Math.min(reason.length, 20)}/20 chars min)`,
      completed: isReasonValid,
    },
  ];

  const optionalItems = [
    {
      id: 'websiteOrSocial',
      label: 'Website or social link (Optional)',
      completed: Boolean(websiteOrSocial) && isWebsiteValid,
      hasError: Boolean(websiteOrSocial) && !isWebsiteValid,
    },
    {
      id: 'hobbyCategories',
      label: `Hobby categories (Optional · ${hobbyCategories.length}/10)`,
      completed: hobbyCategories.length > 0 && hobbyCategories.length <= 10,
      hasError: hobbyCategories.length > 10,
    },
  ];

  const completedRequiredCount = requiredItems.filter((item) => item.completed).length;
  const allRequiredComplete =
    completedRequiredCount === requiredItems.length && isWebsiteValid;

  return {
    requiredItems,
    optionalItems,
    completedRequiredCount,
    totalRequiredCount: requiredItems.length,
    allRequiredComplete,
    isWebsiteValid,
  };
}
