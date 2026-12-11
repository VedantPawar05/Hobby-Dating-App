/**
 * User-related application constants and enumerations.
 */

export const USER_ROLES = {
  USER: 'user',
  ORGANIZER: 'organizer',
  ADMIN: 'admin',
};

export const ALLOWED_ROLES = Object.values(USER_ROLES);

export const GENDERS = [
  'Male',
  'Female',
  'Other',
  'Prefer not to say',
];

const GENDER_ALIAS_MAP = {
  male: 'Male',
  female: 'Female',
  other: 'Other',
  'prefer not to say': 'Prefer not to say',
  prefer_not_to_say: 'Prefer not to say',
};

export function normalizeGender(value) {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return GENDER_ALIAS_MAP[trimmed.toLowerCase()] || trimmed;
}

export const CONNECTION_PREFERENCES = [
  'Friendship',
  'Dating',
  'Both',
];

const CONNECTION_PREF_ALIAS_MAP = {
  friendship: 'Friendship',
  dating: 'Dating',
  both: 'Both',
};

export function normalizeConnectionPreference(value) {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed) return 'Both';
  return CONNECTION_PREF_ALIAS_MAP[trimmed.toLowerCase()] || trimmed;
}

export const SUPPORTED_INTERESTS = [
  'running',
  'hiking',
  'badminton',
  'football',
  'cricket',
  'cycling',
  'padel',
  'climbing',
  'bouldering',
  'tennis',
  'yoga',
  'swimming',
  'cooking',
  'photography',
  'coffee',
  'boardgames',
  'fitness',
  'pickleball',
  'dance',
  'art',
  'music',
  'reading',
  'travel',
  'volunteering',
  'other',
];

export const DEFAULT_ACTIVITIES = [
  'running',
  'hiking',
  'badminton',
  'climbing',
  'cycling',
  'bouldering',
  'tennis',
  'padel',
  'yoga',
  'swimming',
];
