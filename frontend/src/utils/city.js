const CANONICAL_CITY_GROUPS = [
  { canonical: 'Bengaluru', aliases: ['bengaluru', 'bangalore', 'blr'] },
  { canonical: 'Mumbai', aliases: ['mumbai', 'bombay'] },
  { canonical: 'Delhi', aliases: ['delhi', 'new delhi', 'delhi ncr'] },
  { canonical: 'Pune', aliases: ['pune', 'poona'] },
  { canonical: 'Hyderabad', aliases: ['hyderabad', 'hyd'] },
  { canonical: 'Chennai', aliases: ['chennai', 'madras'] },
  { canonical: 'Kolkata', aliases: ['kolkata', 'calcutta'] },
  { canonical: 'Gurugram', aliases: ['gurugram', 'gurgaon'] },
  { canonical: 'Noida', aliases: ['noida'] },
  { canonical: 'Ahmedabad', aliases: ['ahmedabad'] },
  { canonical: 'Jaipur', aliases: ['jaipur'] },
  { canonical: 'Chandigarh', aliases: ['chandigarh'] },
  { canonical: 'Kochi', aliases: ['kochi', 'cochin'] },
  { canonical: 'Goa', aliases: ['goa', 'panaji'] },
  { canonical: 'Surat', aliases: ['surat'] },
  { canonical: 'Lucknow', aliases: ['lucknow'] },
  { canonical: 'Indore', aliases: ['indore'] },
  { canonical: 'Nagpur', aliases: ['nagpur'] },
  { canonical: 'Coimbatore', aliases: ['coimbatore'] },
  { canonical: 'Vadodara', aliases: ['vadodara', 'baroda'] },
  { canonical: 'Visakhapatnam', aliases: ['visakhapatnam', 'vizag'] },
  { canonical: 'Bhopal', aliases: ['bhopal'] },
  { canonical: 'Thiruvananthapuram', aliases: ['thiruvananthapuram', 'trivandrum'] },
  { canonical: 'Mysuru', aliases: ['mysuru', 'mysore'] },
  { canonical: 'Nashik', aliases: ['nashik'] },
  { canonical: 'Udaipur', aliases: ['udaipur'] },
  { canonical: 'Seattle', aliases: ['seattle'] },
  { canonical: 'Portland', aliases: ['portland'] },
  { canonical: 'North Bend', aliases: ['north bend'] },
];

export const SUPPORTED_CITIES = CANONICAL_CITY_GROUPS.map((group) => group.canonical);

const ALIAS_TO_GROUP = new Map();
for (const group of CANONICAL_CITY_GROUPS) {
  for (const alias of group.aliases) {
    ALIAS_TO_GROUP.set(alias, group);
  }
}

/**
 * Resolves a raw city input to an authoritative supported city name, or null if invalid/unsupported.
 */
export function resolveSupportedCity(rawCity, allowedCities = SUPPORTED_CITIES) {
  if (typeof rawCity !== 'string') return null;
  const collapsed = rawCity.trim().replace(/\s+/g, ' ');
  if (!collapsed) return null;

  const lower = collapsed.toLowerCase();
  const group = ALIAS_TO_GROUP.get(lower);
  const candidate = group ? group.canonical : collapsed;

  const list = Array.isArray(allowedCities) && allowedCities.length > 0 ? allowedCities : SUPPORTED_CITIES;
  const matched = list.find((city) => city.toLowerCase() === candidate.toLowerCase());
  return matched || null;
}

/**
 * Filters supported cities by query text, including known city aliases (e.g. "bangalore" -> "Bengaluru").
 */
export function filterSupportedCities(query, allowedCities = SUPPORTED_CITIES) {
  const list = Array.isArray(allowedCities) && allowedCities.length > 0 ? allowedCities : SUPPORTED_CITIES;
  const needle = String(query || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!needle) return list;

  return list.filter((city) => {
    if (city.toLowerCase().includes(needle)) return true;
    const group = CANONICAL_CITY_GROUPS.find((g) => g.canonical.toLowerCase() === city.toLowerCase());
    return group ? group.aliases.some((alias) => alias.includes(needle)) : false;
  });
}

function toTitleCase(value) {
  return value
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Formats city and optional locality consistently across My Hub, Profile, and modals.
 */
export function formatLocationLine(city, locality) {
  const normalizedCity = normalizeCityDisplay(city || '');
  const trimmedLocality = String(locality || '').trim();
  if (normalizedCity && trimmedLocality) {
    return `${normalizedCity}, ${trimmedLocality}`;
  }
  return normalizedCity || trimmedLocality || '';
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
