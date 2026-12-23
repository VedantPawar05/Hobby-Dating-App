import { escapeRegex } from './regex.js';

export const CANONICAL_CITY_GROUPS = [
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

function toTitleCase(value) {
  return value
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Resolves a raw city string to a canonical supported city name, or null if unsupported/empty.
 *
 * @param {string} rawCity
 * @returns {string|null}
 */
export function resolveSupportedCity(rawCity) {
  if (typeof rawCity !== 'string') return null;
  const collapsed = rawCity.trim().replace(/\s+/g, ' ');
  if (!collapsed) return null;

  const group = ALIAS_TO_GROUP.get(collapsed.toLowerCase());
  return group ? group.canonical : null;
}

/**
 * Returns true if the given city matches a supported city or known alias.
 *
 * @param {string} rawCity
 * @returns {boolean}
 */
export function isSupportedCity(rawCity) {
  return resolveSupportedCity(rawCity) !== null;
}

/**
 * Normalizes city input for canonical storage/display while preserving valid mixed-case custom cities.
 * Converts variants like "bangalore", "Bangalore", "BENGALURU" -> "Bengaluru".
 *
 * @param {string} rawCity
 * @returns {string}
 */
export function normalizeCityName(rawCity) {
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
 * Builds a case-insensitive RegExp for city filtering, expanding known city aliases
 * (e.g., "bangalore" / "BENGALURU" match both "Bengaluru" and "Bangalore" records).
 *
 * @param {string} rawCity
 * @returns {RegExp|null}
 */
export function buildCitySearchRegex(rawCity) {
  if (typeof rawCity !== 'string') return null;
  const collapsed = rawCity.trim().replace(/\s+/g, ' ');
  if (!collapsed) return null;

  const lower = collapsed.toLowerCase();
  const group = ALIAS_TO_GROUP.get(lower);
  if (group) {
    return new RegExp(`(?:${group.aliases.map(escapeRegex).join('|')})`, 'i');
  }

  return new RegExp(escapeRegex(collapsed), 'i');
}
