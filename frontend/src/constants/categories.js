export const EVENT_CATEGORIES = [
  'All',
  'Running',
  'Hiking',
  'Badminton',
  'Football',
  'Cricket',
  'Cycling',
  'Padel',
  'Climbing',
  'Cooking',
  'Other',
];

export const SORT_OPTIONS = [
  { label: 'Upcoming Date (Soonest)', value: 'startDateTime_asc' },
  { label: 'Most Popular', value: 'bookedCount_desc' },
  { label: 'Date (Furthest)', value: 'startDateTime_desc' },
  { label: 'Recently Added', value: 'createdAt_desc' },
  { label: 'Price (Low to High)', value: 'price_asc' },
  { label: 'Price (High to Low)', value: 'price_desc' },
];

export const PRICE_OPTIONS = [
  { label: 'All Prices', value: 'all' },
  { label: 'Free Only', value: 'free' },
  { label: 'Paid Only', value: 'paid' },
];

export const AVAILABILITY_OPTIONS = [
  { label: 'All Availability', value: 'all' },
  { label: 'Spots Available', value: 'available' },
  { label: 'Sold Out', value: 'full' },
];

// Exact backend GENDERS enum values: 'Male', 'Female', 'Other', 'Prefer not to say'
export const GENDER_OPTIONS = [
  { label: 'Select gender (optional)', value: '' },
  { label: 'Male', value: 'Male' },
  { label: 'Female', value: 'Female' },
  { label: 'Other', value: 'Other' },
  { label: 'Prefer not to say', value: 'Prefer not to say' },
];

export function normalizeGenderValue(value) {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  const map = {
    male: 'Male',
    female: 'Female',
    other: 'Other',
    'prefer not to say': 'Prefer not to say',
    prefer_not_to_say: 'Prefer not to say',
    'prefer-not-to-say': 'Prefer not to say',
  };
  return map[trimmed.toLowerCase()] || trimmed;
}

export function normalizeConnectionPreferenceValue(value) {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  const map = {
    friendship: 'Friendship',
    friends: 'Friendship',
    dating: 'Dating',
    both: 'Both',
  };
  return map[trimmed.toLowerCase()] || trimmed;
}

// Exact backend CONNECTION_PREFERENCES enum values: 'Friendship', 'Dating', 'Both'
export const CONNECTION_PREFERENCE_OPTIONS = [
  {
    value: 'Friendship',
    label: 'Friendship',
    description: 'Meet activity partners and build platonic social circles.',
  },
  {
    value: 'Dating',
    label: 'Dating',
    description: 'Open to romantic sparks through shared real-world hobbies.',
  },
  {
    value: 'Both',
    label: 'Both',
    description: 'Open to meaningful friendships as well as dating connections.',
  },
];

// Exact backend SUPPORTED_INTERESTS values
export const MAX_INTEREST_SELECTIONS = 20;

export const SUPPORTED_INTEREST_OPTIONS = [
  { value: 'running', label: 'Running' },
  { value: 'hiking', label: 'Hiking' },
  { value: 'badminton', label: 'Badminton' },
  { value: 'football', label: 'Football' },
  { value: 'cricket', label: 'Cricket' },
  { value: 'cycling', label: 'Cycling' },
  { value: 'padel', label: 'Padel' },
  { value: 'climbing', label: 'Climbing' },
  { value: 'bouldering', label: 'Bouldering' },
  { value: 'tennis', label: 'Tennis' },
  { value: 'yoga', label: 'Yoga' },
  { value: 'swimming', label: 'Swimming' },
  { value: 'cooking', label: 'Cooking' },
  { value: 'photography', label: 'Photography' },
  { value: 'coffee', label: 'Coffee' },
  { value: 'boardgames', label: 'Board Games' },
  { value: 'fitness', label: 'Fitness' },
  { value: 'pickleball', label: 'Pickleball' },
  { value: 'dance', label: 'Dance' },
  { value: 'art', label: 'Art' },
  { value: 'music', label: 'Music' },
  { value: 'reading', label: 'Reading' },
  { value: 'travel', label: 'Travel' },
  { value: 'volunteering', label: 'Volunteering' },
  { value: 'other', label: 'Other' },
];
