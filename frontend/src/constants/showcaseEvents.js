import { cityMatchesFilter, getCityMatchTerms } from '../utils/city.js';

export const GUEST_SHOWCASE_EVENTS = [
  {
    _id: 'preview-park-run',
    isPreview: true,
    title: 'Sunday Morning Park Run',
    category: 'Running',
    price: 0,
    priceLabel: 'Free',
    coverImage: '/images/categories/running.webp',
    scheduleLabel: 'Featured Format · Sunday 7:00 AM',
    location: {
      address: 'Cubbon Park Bandstand',
      city: 'Bengaluru',
    },
    capacity: 10,
    bookedCount: 0,
    organizer: {
      fullName: 'Community Run Club',
    },
    status: 'published',
  },
  {
    _id: 'preview-badminton-doubles',
    isPreview: true,
    highlighted: true,
    title: 'Doubles Night at the Courts',
    category: 'Badminton',
    price: 450,
    priceLabel: '₹450',
    coverImage: '/images/categories/badminton.webp',
    scheduleLabel: 'Featured Format · Friday 7:30 PM',
    location: {
      address: 'Khar Gymkhana Courts',
      city: 'Mumbai',
    },
    capacity: 10,
    bookedCount: 0,
    organizer: {
      fullName: 'Community Court Host',
    },
    status: 'published',
  },
  {
    _id: 'preview-sunrise-trail',
    isPreview: true,
    title: 'Sunrise Trail Walk',
    category: 'Hiking',
    price: 0,
    priceLabel: 'Free',
    coverImage: '/images/categories/hiking.webp',
    scheduleLabel: 'Featured Format · Saturday 6:00 AM',
    location: {
      address: 'Vetal Tekdi Trailhead',
      city: 'Pune',
    },
    capacity: 12,
    bookedCount: 0,
    organizer: {
      fullName: 'Community Trail Host',
    },
    status: 'published',
  },
];

export function filterShowcaseEvents(filters = {}) {
  const search = (filters.search || '').trim().toLowerCase();
  const category = (filters.category || '').trim().toLowerCase();
  const city = (filters.city || '').trim();
  const priceType = filters.priceType || 'all';
  const searchCityTerms = search ? getCityMatchTerms(search) : [];

  return GUEST_SHOWCASE_EVENTS.filter((ev) => {
    if (category && ev.category.toLowerCase() !== category) return false;
    if (city && !cityMatchesFilter(ev.location?.city, city)) return false;
    if (priceType === 'free' && Number(ev.price) > 0) return false;
    if (priceType === 'paid' && Number(ev.price) === 0) return false;
    if (search) {
      const haystack = `${ev.title} ${ev.category} ${ev.location?.address || ''} ${ev.location?.city || ''}`.toLowerCase();
      const matchedText = haystack.includes(search);
      const matchedCityAlias = searchCityTerms.some((term) =>
        (ev.location?.city || '').toLowerCase().includes(term)
      );
      if (!matchedText && !matchedCityAlias) return false;
    }
    return true;
  });
}
