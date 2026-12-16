export const GUEST_SHOWCASE_EVENTS = [
  {
    _id: 'preview-park-run',
    isPreview: true,
    title: 'Sunday Morning Park Run',
    category: 'Running',
    price: 0,
    priceLabel: 'Free',
    coverImage: '/images/categories/running.webp',
    startDateTime: '2026-12-20T01:30:00.000Z',
    endDateTime: '2026-12-20T03:00:00.000Z',
    location: {
      address: 'Cubbon Park Bandstand',
      city: 'Bengaluru',
    },
    capacity: 10,
    bookedCount: 6,
    organizer: {
      fullName: 'Aarav Mehta',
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
    startDateTime: '2026-12-18T14:00:00.000Z',
    endDateTime: '2026-12-18T16:00:00.000Z',
    location: {
      address: 'PlayArena Indiranagar',
      city: 'Bengaluru',
    },
    capacity: 10,
    bookedCount: 8,
    organizer: {
      fullName: 'Rhea Sen',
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
    startDateTime: '2026-12-20T00:00:00.000Z',
    endDateTime: '2026-12-20T02:30:00.000Z',
    location: {
      address: 'Turahalli Forest Edge',
      city: 'Bengaluru',
    },
    capacity: 12,
    bookedCount: 3,
    organizer: {
      fullName: 'Aarav Mehta',
    },
    status: 'published',
  },
];

export function filterShowcaseEvents(filters = {}) {
  const search = (filters.search || '').trim().toLowerCase();
  const category = (filters.category || '').trim().toLowerCase();
  const city = (filters.city || '').trim().toLowerCase();
  const priceType = filters.priceType || 'all';

  return GUEST_SHOWCASE_EVENTS.filter((ev) => {
    if (category && ev.category.toLowerCase() !== category) return false;
    if (city && !(ev.location?.city || '').toLowerCase().includes(city)) return false;
    if (priceType === 'free' && Number(ev.price) > 0) return false;
    if (priceType === 'paid' && Number(ev.price) === 0) return false;
    if (search) {
      const haystack = `${ev.title} ${ev.category} ${ev.location?.address || ''} ${ev.location?.city || ''}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });
}
