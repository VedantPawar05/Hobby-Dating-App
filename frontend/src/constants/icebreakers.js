/**
 * Predefined, category-aware conversation icebreakers for VibeMeet meetups.
 * Designed to be friendly, inclusive, group-safe, and free of personal data collection.
 */
export const CATEGORY_ICEBREAKERS = {
  Running: [
    'What is your favorite local route or park for an easy morning run?',
    'Do you run with music/podcasts, or do you prefer soaking in the surroundings?',
    'What is your go-to post-run breakfast or coffee order?',
  ],
  Hiking: [
    'Which trail or viewpoint has given you the best sunrise or sunset so far?',
    'Are you a steady-pace hiker or someone who stops for every photo and view?',
    'What is one snack you always pack for a weekend trek?',
  ],
  Badminton: [
    'Do you prefer fast-paced doubles rallies or strategic singles games?',
    'What is the most memorable rally or comeback match you have played?',
    'How did you first pick up a racket?',
  ],
  Football: [
    'Which position do you enjoy playing most in a casual pickup game?',
    'What is the best goal or assist you remember from a weekend match?',
    'Do you follow a favorite club or mainly enjoy playing?',
  ],
  Cricket: [
    'Are you more of a batter, bowler, or all-rounder in weekend matches?',
    'What is your favorite format—quick box cricket or a longer Sunday game?',
    'What is your best memory from playing cricket with friends?',
  ],
  Cycling: [
    'What is the most scenic stretch you have cycled around the city?',
    'Early-morning peloton rides or relaxed evening loops—which do you prefer?',
    'Where is your favorite pit stop for chai or coffee after a ride?',
  ],
  Padel: [
    'What drew you to padel—the wall rebounds, doubles teamwork, or fast rallies?',
    'Have you tried other racket sports before picking up padel?',
    'What is the best shot to pull off in a friendly doubles game?',
  ],
  Climbing: [
    'Do you enjoy technical balance problems or dynamic overhanging routes?',
    'How did you get over your first-day nerves on the wall?',
    'What is one climbing move or hold type you are practicing right now?',
  ],
  Cooking: [
    'What is one dish you could happily cook for a table of friends any weekend?',
    'Do you follow recipes closely or improvise as you go?',
    'What ingredient or spice instantly upgrades your favorite meal?',
  ],
  Other: [
    'What sparked your interest in trying this activity today?',
    'What is one hobby you have been wanting to explore more this year?',
    'How do you usually like to spend a free weekend morning?',
  ],
};

/**
 * Returns the predefined icebreaker prompts for a given event category.
 */
export function getIcebreakersForCategory(category) {
  if (!category || typeof category !== 'string') {
    return CATEGORY_ICEBREAKERS.Other;
  }
  const key = Object.keys(CATEGORY_ICEBREAKERS).find(
    (k) => k.toLowerCase() === category.trim().toLowerCase()
  );
  return CATEGORY_ICEBREAKERS[key || 'Other'];
}
