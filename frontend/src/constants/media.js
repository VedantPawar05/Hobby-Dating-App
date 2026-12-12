export const HERO_IMAGES = {
  socialMeetup: '/images/hero/social-meetup-hero.webp',
};

export const CATEGORY_COVER_IMAGES = {
  Running: '/images/categories/running.webp',
  Hiking: '/images/categories/hiking.webp',
  Badminton: '/images/categories/badminton.webp',
  Football: '/images/categories/football.webp',
  Cricket: '/images/categories/cricket.webp',
  Cycling: '/images/categories/cycling.webp',
  Padel: '/images/categories/padel.webp',
  Climbing: '/images/categories/climbing.webp',
  Cooking: '/images/categories/cooking.webp',
  Other: '/images/categories/other.webp',
};

export function getCategoryFallbackImage(category) {
  if (!category) return CATEGORY_COVER_IMAGES.Other;
  return CATEGORY_COVER_IMAGES[category] || CATEGORY_COVER_IMAGES.Other;
}

export function getEventCoverImage(eventOrCover, category) {
  if (eventOrCover && typeof eventOrCover === 'object') {
    const cover = typeof eventOrCover.coverImage === 'string' ? eventOrCover.coverImage.trim() : '';
    return cover || getCategoryFallbackImage(eventOrCover.category);
  }
  const cover = typeof eventOrCover === 'string' ? eventOrCover.trim() : '';
  return cover || getCategoryFallbackImage(category);
}
