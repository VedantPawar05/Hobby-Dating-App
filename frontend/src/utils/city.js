const CANONICAL_CITY_GROUPS = [
  {
    canonical: 'Bengaluru',
    aliases: ['bengaluru', 'bangalore', 'blr'],
  },
];

const ALIAS_TO_GROUP = new Map();
for (const group of CANONICAL_CITY_GROUPS) {
  for (const alias of group.aliases) {
    ALIAS_TO_GROUP.set(alias, group);
  }
}

function toTitleCase(value) {
  return value
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Normalizes city text for consistent display and storage across onboarding, profiles,
 * event cards, and filters (e.g. "bangalore", "Bangalore", "BENGALURU" -> "Bengaluru").
 */
export function normalizeCityDisplay(rawCity) {
  if (typeof rawCity !== 'string') return '';
  const collapsed = rawCity.trim().replace(/\s+/g, ' ');
  if (!collapsed) return '';

  const lower = collapsed.toLowerCase();
  const group = ALIAS_TO_GROUP.get(lower);
  if (group) {
    return group.canonical;
  }

  if (collapsed === lower || collapsed === collapsed.toUpperCase()) {
    return toTitleCase(collapsed);
  }

  return collapsed;
}

/**
 * Returns lowercase canonical comparison terms for a city value so aliases like
 * "bangalore" and "BENGALURU" match "Bengaluru" in client-side searches and filters.
 */
export function getCityMatchTerms(rawCity) {
  const collapsed = String(rawCity || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!collapsed) return [];

  const group = ALIAS_TO_GROUP.get(collapsed);
  if (group) {
    return group.aliases;
  }
  return [collapsed];
}

/**
 * Case-insensitive, trimmed city matcher supporting canonical aliases (Bengaluru/Bangalore).
 */
export function cityMatchesFilter(targetCity, filterCity) {
  const filterTerms = getCityMatchTerms(filterCity);
  if (filterTerms.length === 0) return true;

  const targetNormalized = String(targetCity || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!targetNormalized) return false;

  const targetCanonical = normalizeCityDisplay(targetNormalized).toLowerCase();
  return filterTerms.some(
    (term) => targetNormalized.includes(term) || targetCanonical.includes(term)
  );
}
