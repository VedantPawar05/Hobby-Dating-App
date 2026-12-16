export const PROFILE_COMPLETION_STEPS = [
  { key: 'fullName', label: 'Full Name', weight: 10, tab: 'edit' },
  { key: 'email', label: 'Email Address', weight: 10, tab: 'overview' },
  { key: 'city', label: 'Home City', weight: 15, tab: 'edit' },
  { key: 'dateOfBirth', label: 'Date of Birth', weight: 10, tab: 'edit' },
  { key: 'gender', label: 'Gender', weight: 10, tab: 'edit' },
  { key: 'bio', label: 'Bio / About You', weight: 15, tab: 'edit' },
  { key: 'interests', label: 'Hobbies & Interests', weight: 15, tab: 'edit' },
  { key: 'profilePicture', label: 'Profile Picture', weight: 15, tab: 'edit' },
];

/**
 * Mirrors backend UserService.getProfileCompletion() field rules and weights
 * so Profile and My Hub display identical completion percentages immediately after saves.
 */
export function calculateProfileCompletion(user) {
  if (!user) return null;

  const checks = {
    fullName: Boolean(user.fullName && String(user.fullName).trim().length >= 2),
    email: Boolean(user.email),
    city: Boolean(user.city && String(user.city).trim().length > 0),
    dateOfBirth: Boolean(user.dateOfBirth),
    gender: Boolean(user.gender),
    bio: Boolean(user.bio && String(user.bio).trim().length > 0),
    interests: Boolean(Array.isArray(user.interests) && user.interests.length > 0),
    profilePicture: Boolean(user.profilePicture && String(user.profilePicture).trim().length > 0),
  };

  let percentage = 0;
  const completedFields = [];
  const missingFields = [];

  for (const step of PROFILE_COMPLETION_STEPS) {
    if (checks[step.key]) {
      percentage += step.weight;
      completedFields.push(step.key);
    } else {
      missingFields.push(step.key);
    }
  }

  const cappedPercentage = Math.min(percentage, 100);
  return {
    percentage: cappedPercentage,
    isComplete: cappedPercentage === 100,
    completedFields,
    missingFields,
  };
}
