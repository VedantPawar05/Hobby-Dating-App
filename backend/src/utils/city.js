import { escapeRegex } from './regex.js';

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
