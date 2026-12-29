'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Calendar,
  Compass,
  Flame,
  Heart,
  MapPin,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { eventService } from '../../services/event.service.js';
import EventCard, { GuestEventLoginModal } from '../events/EventCard.js';
import ActivityInspirationCard, {
  ACTIVITY_INSPIRATION_CARDS,
} from '../events/ActivityInspirationCard.js';
import ErrorState from '../common/ErrorState.js';
import { HERO_IMAGES } from '../../constants/media.js';
import { SUPPORTED_CITIES, normalizeCityDisplay } from '../../utils/city.js';
import { filterUpcomingPublicEvents } from '../../utils/eventFilters.js';
import { formatPrice, getAvailableSlots } from '../../utils/formatters.js';

const VIBE_CATEGORIES = [
  { label: 'Running', emoji: '🏃', subtitle: '5Ks & park paces', bg: '#C6E9D1' },
  { label: 'Hiking', emoji: '🥾', subtitle: 'Sunrise trails', bg: '#FDE69A' },
  { label: 'Badminton', emoji: '🏸', subtitle: 'Court rallies', bg: '#C5E0FD' },
  { label: 'Football', emoji: '⚽', subtitle: 'Turf kickabouts', bg: '#C6E9D1' },
  { label: 'Cricket', emoji: '🏏', subtitle: 'Weekend nets', bg: '#FDE69A' },
  { label: 'Cycling', emoji: '🚴', subtitle: 'Morning pelotons', bg: '#C4BFF8' },
  { label: 'Padel', emoji: '🎾', subtitle: 'Mixed doubles', bg: '#C5E0FD' },
  { label: 'Climbing', emoji: '🧗', subtitle: 'Indoor bouldering', bg: '#F7BA89' },
  { label: 'Cooking', emoji: '🍳', subtitle: 'Shared tables', bg: '#F6C5CC' },
  { label: 'Other', emoji: '✨', subtitle: 'Tech, art & games', bg: '#C4BFF8' },
];

const ACTIVITY_FORMAT_HIGHLIGHTS = [
  {
    id: 'f1',
    activity: 'Morning Run Clubs',
    accentBg: '#C6E9D1',
    description:
      'Show up for an easy weekend 5K at a local park, grab filter coffee afterward, and meet neighbors who share your pace—with zero forced small talk.',
    cityLabel: 'Bengaluru · Parks & Trails',
    formatDetail: 'Weekend Group Format · Up to 12 spots',
  },
  {
    id: 'f2',
    activity: 'Court & Climbing Nights',
    accentBg: '#FDE69A',
    description:
      'Rally in doubles badminton, padel, or bouldering sessions where cheering each other on makes introductions effortless before the 24-hour mixer opens.',
    cityLabel: 'Mumbai · Courts & Gyms',
    formatDetail: 'Midweek Social Format · QR Check-In',
  },
  {
    id: 'f3',
    activity: 'Small-Table Workshops',
    accentBg: '#C4BFF8',
    description:
      'Share a cooking counter or weekend craft table in a relaxed small group. One-way tags stay strictly private unless two attendees both match.',
    cityLabel: 'Pune · Cafes & Studios',
    formatDetail: 'Curated Table Format · Consent-first tags',
  },
];

function EventsGridSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="bg-white rounded-3xl border border-[#123524]/10 overflow-hidden animate-pulse"
        >
          <div className="h-48 bg-[#EFECE3]" />
          <div className="p-5 space-y-3">
            <div className="h-4 w-24 rounded-full bg-[#EFECE3]" />
            <div className="h-5 w-3/4 rounded-full bg-[#EFECE3]" />
            <div className="h-4 w-1/2 rounded-full bg-[#EFECE3]" />
            <div className="pt-3 border-t border-[#123524]/8 flex justify-between">
              <div className="h-4 w-16 rounded-full bg-[#EFECE3]" />
              <div className="h-4 w-20 rounded-full bg-[#EFECE3]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function HomePageClient({ initialEvents = [], initialError = '' }) {
  const router = useRouter();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [upcomingEvents, setUpcomingEvents] = useState(() =>
    filterUpcomingPublicEvents(initialEvents)
  );
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState(initialError);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [spotlightLoginOpen, setSpotlightLoginOpen] = useState(false);

  // Functional Hero Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState('');

  const loadFeaturedEvents = useCallback(async () => {
    setEventsLoading(true);
    setEventsError('');
    try {
      const userCity = isAuthenticated && user?.city ? user.city.trim() : '';

      if (userCity) {
        const [nearRes, allRes] = await Promise.all([
          eventService.getEvents({ limit: 9, city: userCity, timeframe: 'upcoming' }),
          eventService.getEvents({ limit: 9, timeframe: 'upcoming' }),
        ]);
        const nearEvents = filterUpcomingPublicEvents(nearRes?.data?.events || []);
        const allEvents = filterUpcomingPublicEvents(allRes?.data?.events || []);
        const seenIds = new Set(nearEvents.map((e) => String(e._id)));
        const merged = [...nearEvents];
        for (const evt of allEvents) {
          if (!seenIds.has(String(evt._id))) {
            merged.push(evt);
          }
        }
        setUpcomingEvents(merged);
      } else {
        const allRes = await eventService.getEvents({ limit: 9, timeframe: 'upcoming' });
        setUpcomingEvents(filterUpcomingPublicEvents(allRes?.data?.events || []));
      }
    } catch (err) {
      setUpcomingEvents([]);
      setEventsError(err?.message || 'Unable to load upcoming events right now.');
    } finally {
      setEventsLoading(false);
    }
  }, [isAuthenticated, user?.city]);

  useEffect(() => {
    if (isAuthenticated && user?.city) {
      loadFeaturedEvents();
    }
  }, [isAuthenticated, user?.city, loadFeaturedEvents]);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    const q = searchQuery.trim();
    if (q) params.set('search', q);
    if (selectedCity) params.set('city', selectedCity);
    const qs = params.toString();
    router.push(qs ? `/events?${qs}` : '/events');
  };

  // Trending events: prioritize events with higher bookedCount, then soonest startDateTime
  const { trendingEvents, featuredEvents, featuredSpotlight } = useMemo(() => {
    if (!upcomingEvents.length) {
      return { trendingEvents: [], featuredEvents: [], featuredSpotlight: null };
    }
    const byPopularity = [...upcomingEvents].sort((a, b) => {
      const diff = (b.bookedCount || 0) - (a.bookedCount || 0);
      if (diff !== 0) return diff;
      return new Date(a.startDateTime) - new Date(b.startDateTime);
    });
    const trending = byPopularity.slice(0, 3);
    const trendingIds = new Set(trending.map((e) => String(e._id)));
    const featured = upcomingEvents
      .filter((e) => !trendingIds.has(String(e._id)))
      .slice(0, 3);

    return {
      trendingEvents: trending,
      featuredEvents: featured,
      featuredSpotlight: trending[0] || upcomingEvents[0] || null,
    };
  }, [upcomingEvents]);

  const showInspirationFallback = !eventsLoading && !eventsError && upcomingEvents.length === 0;

  return (
    <div className="space-y-14 sm:space-y-20 pb-4 bg-[#F8F5EE]">
      {/* 1. HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-8">
        <div className="relative overflow-hidden rounded-3xl sm:rounded-[32px] bg-[#123524] text-[#F8F5EE] px-6 py-8 sm:px-10 sm:py-11 lg:px-14 lg:py-12 shadow-[0_20px_50px_-15px_rgba(13,38,26,0.35)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Copy + Functional Search */}
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 text-[#B5F261] text-xs font-semibold tracking-wide">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Activity-First Social Discovery</span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-[50px] font-extrabold tracking-tight leading-[1.08] text-balance">
                Meet Real People Through <span className="text-[#B5F261]">Things You Love.</span>
              </h1>

              <p className="text-sm sm:text-base lg:text-lg text-[#F8F5EE]/80 max-w-xl leading-relaxed">
                Skip endless swiping. Discover curated runs, board game nights, photography walks,
                and workshops. Check in via QR at the venue and connect naturally in the 24-hour
                mixer.
              </p>

              {/* Functional Event Search Bar */}
              <form
                onSubmit={handleHeroSearch}
                role="search"
                aria-label="Search upcoming events"
                className="bg-white/95 rounded-2xl sm:rounded-full p-2 shadow-xl border border-white/20 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-2xl"
              >
                <div className="flex items-center gap-2.5 flex-1 px-3 py-1.5">
                  <Search className="w-4 h-4 text-[#123524]/55 shrink-0" aria-hidden="true" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search runs, badminton, tech, art..."
                    aria-label="Search events by keyword"
                    className="w-full bg-transparent text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none"
                  />
                </div>

                <div className="h-px sm:h-6 sm:w-px bg-[#123524]/12 mx-1 sm:mx-0" />

                <div className="flex items-center gap-2 px-3 py-1.5 sm:w-44">
                  <MapPin className="w-4 h-4 text-[#123524]/55 shrink-0" aria-hidden="true" />
                  <select
                    value={selectedCity}
                    onChange={(e) => setSelectedCity(e.target.value)}
                    aria-label="Filter by city"
                    className="w-full bg-transparent text-sm font-medium text-[#123524] focus:outline-none cursor-pointer"
                  >
                    <option value="">All Cities</option>
                    {SUPPORTED_CITIES.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl sm:rounded-full bg-[#123524] text-[#F8F5EE] text-sm font-bold hover:bg-[#1C4D35] active:scale-[0.98] transition-all cursor-pointer shrink-0"
                >
                  <span>Find Events</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>

              {/* CTA Pair */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/events"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#B5F261] text-[#123524] font-bold text-sm hover:bg-[#C6F67F] active:scale-[0.98] transition-all shadow-sm"
                >
                  <span>Explore All Events</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                {isAuthenticated ? (
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-[#F8F5EE]/30 text-[#F8F5EE] font-semibold text-sm hover:bg-white/10 transition-colors"
                  >
                    Go to My Hub
                  </Link>
                ) : (
                  <Link
                    href="/register"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-[#F8F5EE]/30 text-[#F8F5EE] font-semibold text-sm hover:bg-white/10 transition-colors"
                  >
                    Join Free
                  </Link>
                )}
              </div>

              {/* Trust Strip */}
              <div className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-white/15 text-xs sm:text-sm text-[#F8F5EE]/85">
                <div className="flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-[#B5F261] shrink-0" aria-hidden="true" />
                  <span>QR-verified attendance</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#B5F261] shrink-0" aria-hidden="true" />
                  <span>Consent-first 24h mixer</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#B5F261] shrink-0" aria-hidden="true" />
                  <span>10 curated activity categories</span>
                </div>
              </div>
            </div>

            {/* Right Visual Card */}
            <div className="lg:col-span-5 relative">
              <div className="relative rounded-3xl overflow-hidden bg-[#1D4E35] border border-white/15 shadow-2xl h-[300px] sm:h-[380px]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGES.socialMeetup}
                    alt="Community members talking and smiling together after an outdoor activity"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#1C4D35] to-[#0D261A]" />
                )}

                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D261A]/85 via-[#0D261A]/20 to-transparent"
                  aria-hidden="true"
                />

                {/* Top-right QR Verified badge */}
                <div className="hidden sm:flex absolute top-4 right-4 items-center gap-2 rounded-full bg-[#B5F261] text-[#123524] px-3.5 py-2 shadow-lg">
                  <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="text-xs font-extrabold">QR Verified Entry</span>
                </div>

                {/* Bottom-left Live / Highlight Card */}
                {featuredSpotlight ? (
                  <Link
                    href={`/events/${featuredSpotlight._id}`}
                    onClick={(e) => {
                      if (!authLoading && !isAuthenticated) {
                        e.preventDefault();
                        setSpotlightLoginOpen(true);
                      }
                    }}
                    className="hidden sm:block absolute bottom-4 left-4 right-4 rounded-2xl bg-[#F8F5EE]/95 backdrop-blur-md text-[#123524] p-4 shadow-xl border border-[#123524]/10 hover:bg-white transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
                      <span>
                        {featuredSpotlight.activityType ||
                          featuredSpotlight.category ||
                          'Upcoming Activity'}
                      </span>
                      <span className="tabular-nums text-[#123524]">
                        {formatPrice(featuredSpotlight.price)}
                      </span>
                    </div>
                    <p className="font-display text-sm font-bold text-[#123524] mt-0.5 truncate">
                      {featuredSpotlight.title}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[#123524]/70">
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {featuredSpotlight.location?.city || 'Community Venue'}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold tabular-nums shrink-0">
                        <Calendar className="w-3 h-3" aria-hidden="true" />
                        {getAvailableSlots(
                          featuredSpotlight.bookedCount || 0,
                          featuredSpotlight.capacity || 0
                        )}{' '}
                        spots left
                      </span>
                    </div>
                  </Link>
                ) : (
                  <div className="hidden sm:flex absolute bottom-4 left-4 right-4 rounded-2xl bg-[#F8F5EE]/95 backdrop-blur-md text-[#123524] p-4 shadow-xl items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
                        Mutual Match Flow
                      </p>
                      <p className="font-display text-sm font-bold text-[#123524]">
                        Chat unlocks only when both tag
                      </p>
                    </div>
                    <span className="w-9 h-9 rounded-full bg-[#F58FA3] text-[#123524] flex items-center justify-center shrink-0">
                      <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ACTIVITY CATEGORIES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/55">
              Explore By Interest
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#123524] mt-0.5">
              Pick Your Vibe
            </h2>
          </div>
          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#123524] hover:underline underline-offset-4"
          >
            <span>Browse all categories</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {VIBE_CATEGORIES.map((cat) => (
            <Link
              key={cat.label}
              href={`/events?category=${encodeURIComponent(cat.label)}`}
              className="group flex items-center gap-3 p-3.5 rounded-2xl bg-white border border-[#123524]/12 hover:border-[#123524]/35 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-10px_rgba(18,53,36,0.14)] transition-all duration-200"
            >
              <span
                className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 transition-transform duration-200 group-hover:scale-105"
                style={{ backgroundColor: cat.bg }}
                aria-hidden="true"
              >
                {cat.emoji}
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#123524] truncate">
                  {cat.label}
                </p>
                <p className="text-[11px] text-[#123524]/60 truncate">{cat.subtitle}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. TRENDING EVENTS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
              <Flame className="w-3.5 h-3.5 text-[#9A5114]" aria-hidden="true" />
              <span>Live Community Picks</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#123524] mt-0.5">
              Trending Events
            </h2>
            <p className="text-sm sm:text-base text-[#123524]/75 mt-1">
              {showInspirationFallback
                ? 'No live meetups scheduled right now — explore popular activity ideas to try next.'
                : isAuthenticated && user?.city
                  ? `Upcoming approved meetups near ${normalizeCityDisplay(user.city)} and across VibeMeet.`
                  : 'Upcoming approved meetups with open spots and verified hosts.'}
            </p>
          </div>
          <Link
            href="/events"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#123524] text-[#F8F5EE] text-xs font-semibold hover:bg-[#1C4D35] active:scale-[0.98] transition-all"
          >
            <span>Explore Events</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {eventsLoading ? (
          <EventsGridSkeleton />
        ) : eventsError ? (
          <ErrorState
            title="Could not load upcoming events"
            message={eventsError}
            onRetry={loadFeaturedEvents}
          />
        ) : showInspirationFallback ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {ACTIVITY_INSPIRATION_CARDS.map((item) => (
              <ActivityInspirationCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {trendingEvents.map((evt) => (
              <EventCard key={evt._id} event={evt} />
            ))}
          </div>
        )}
      </section>

      {/* 4. FEATURED EVENTS (Displayed when additional real upcoming events exist) */}
      {!eventsLoading && !eventsError && featuredEvents.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
                <Compass className="w-3.5 h-3.5 text-[#123524]" aria-hidden="true" />
                <span>Curated Upcoming Schedule</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#123524] mt-0.5">
                Featured Events
              </h2>
            </div>
            <Link
              href="/events"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#123524] hover:underline underline-offset-4"
            >
              <span>See full calendar</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {featuredEvents.length >= 2 ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-6">
                <EventCard event={featuredEvents[0]} imageHeightClass="h-64 sm:h-72" />
              </div>
              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-5">
                {featuredEvents.slice(1).map((evt) => (
                  <EventCard key={evt._id} event={evt} imageHeightClass="h-40" />
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {featuredEvents.map((evt) => (
                <EventCard key={evt._id} event={evt} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* 5. HOW VIBEMEET WORKS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/55">
            Simple, Safe, Real-Life First
          </p>
          <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#123524] mt-0.5">
            How VibeMeet Works
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-3xl bg-[#FDE69A] p-7 space-y-4 border border-[#123524]/8 transition-transform duration-200 hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex w-9 h-9 rounded-full bg-[#123524] text-[#F8F5EE] items-center justify-center font-display text-sm font-bold">
                1
              </span>
              <Calendar className="w-5 h-5 text-[#123524]/60" aria-hidden="true" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#123524]">Book an Activity</h3>
            <p className="text-sm text-[#123524]/80 leading-relaxed">
              Browse verified runs, treks, sports, and hobby tables in your city. Reserve your spot
              and receive a unique QR pass.
            </p>
          </div>

          <div className="rounded-3xl bg-[#C4BFF8] p-7 space-y-4 border border-[#123524]/8 transition-transform duration-200 hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex w-9 h-9 rounded-full bg-[#123524] text-[#F8F5EE] items-center justify-center font-display text-sm font-bold">
                2
              </span>
              <QrCode className="w-5 h-5 text-[#123524]/60" aria-hidden="true" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#123524]">
              Show Up &amp; Scan QR
            </h3>
            <p className="text-sm text-[#123524]/80 leading-relaxed">
              Your host scans your QR ticket at the venue. Verified attendance unlocks the private
              24-hour post-event mixer.
            </p>
          </div>

          <div className="rounded-3xl bg-[#C6E9D1] p-7 space-y-4 border border-[#123524]/8 transition-transform duration-200 hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex w-9 h-9 rounded-full bg-[#123524] text-[#F8F5EE] items-center justify-center font-display text-sm font-bold">
                3
              </span>
              <Heart className="w-5 h-5 text-[#123524]/60" aria-hidden="true" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#123524]">
              Tag &amp; Match Naturally
            </h3>
            <p className="text-sm text-[#123524]/80 leading-relaxed">
              Privately tag people you enjoyed meeting after the session. Mutual interest unlocks
              direct 1:1 chat with zero awkwardness.
            </p>
          </div>
        </div>
      </section>

      {/* 6. WHY VIBEMEET — 3-COLUMN TRUST STRIP */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl sm:rounded-[32px] bg-[#123524] text-[#F8F5EE] p-7 sm:p-10 lg:p-12 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#B5F261]">
                Built Around Real Presence
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
                Why Members Prefer VibeMeet
              </h2>
            </div>
            <Link
              href="/safety"
              className="text-xs font-bold text-[#B5F261] hover:underline underline-offset-4"
            >
              Read our Safety Charter →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl bg-white/8 border border-white/10 p-5 space-y-2">
              <QrCode className="w-5 h-5 text-[#B5F261]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold">Verified In-Person Attendance</h3>
              <p className="text-xs sm:text-sm text-[#F8F5EE]/75 leading-relaxed">
                No ghost profiles or endless chatting with strangers who never show up. Every mixer
                member checked in on site.
              </p>
            </div>

            <div className="rounded-2xl bg-white/8 border border-white/10 p-5 space-y-2">
              <ShieldCheck className="w-5 h-5 text-[#B5F261]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold">Curated &amp; Moderated Hosts</h3>
              <p className="text-xs sm:text-sm text-[#F8F5EE]/75 leading-relaxed">
                Every organizer application and event listing is reviewed by VibeMeet moderators
                before going live.
              </p>
            </div>

            <div className="rounded-2xl bg-white/8 border border-white/10 p-5 space-y-2">
              <Heart className="w-5 h-5 text-[#F58FA3]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold">Consent-First Matching</h3>
              <p className="text-xs sm:text-sm text-[#F8F5EE]/75 leading-relaxed">
                Tag someone quietly after the meetup—no rejection notifications, and only mutual
                tags unlock 1:1 chat.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. COMMUNITY EXPERIENCE FORMATS (Non-fabricated showcase) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/55">
            Community Formats
          </p>
          <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#123524] mt-0.5">
            How Every Vibe Connects
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {ACTIVITY_FORMAT_HIGHLIGHTS.map((item) => (
            <article
              key={item.id}
              className="bg-white rounded-3xl border border-[#123524]/12 p-6 flex flex-col justify-between gap-5 shadow-[0_4px_20px_-6px_rgba(18,53,36,0.06)] hover:border-[#123524]/25 transition-all duration-200"
            >
              <div className="space-y-3.5">
                <span
                  className="inline-block px-3 py-1 rounded-full text-xs font-semibold text-[#123524]"
                  style={{ backgroundColor: item.accentBg }}
                >
                  {item.activity}
                </span>
                <p className="text-sm text-[#123524]/85 leading-relaxed">{item.description}</p>
              </div>

              <div className="pt-4 border-t border-[#123524]/10 space-y-0.5">
                <p className="font-display text-sm font-bold text-[#123524] truncate">
                  {item.cityLabel}
                </p>
                <p className="text-xs text-[#123524]/70 tabular-nums">{item.formatDetail}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 8. HOST CTA BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl sm:rounded-[32px] bg-[#F7BA89] p-7 sm:p-10 lg:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-xl space-y-2.5">
            <span className="inline-block px-3 py-1 rounded-full bg-[#123524] text-[#F8F5EE] text-xs font-bold">
              Community Hosts
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#123524]">
              Lead a Run Club, Hike, or Hobby Meetup
            </h2>
            <p className="text-sm sm:text-base text-[#123524]/80 leading-relaxed">
              Apply to host curated real-world activities. Track RSVPs, scan QR passes at check-in,
              and build a welcoming local community.
            </p>
          </div>
          <Link
            href="/become-organizer"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#123524] text-[#F8F5EE] font-bold text-sm hover:bg-[#1C4D35] active:scale-[0.98] transition-all shrink-0"
          >
            <span>Apply to Host</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* 9. BOTTOM JOIN CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
        <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#123524]">
          Ready for Real-World Connections?
        </h2>
        <p className="text-sm sm:text-base text-[#123524]/70 max-w-lg mx-auto">
          Join free in 60 seconds, pick your favorite hobbies, and reserve your first weekend
          experience.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {isAuthenticated ? (
            <Link
              href="/events"
              className="px-7 py-3.5 rounded-full bg-[#B5F261] text-[#123524] font-bold text-sm hover:bg-[#C6F67F] active:scale-[0.98] transition-all"
            >
              Discover Activities
            </Link>
          ) : (
            <>
              <Link
                href="/register"
                className="px-7 py-3.5 rounded-full bg-[#B5F261] text-[#123524] font-bold text-sm hover:bg-[#C6F67F] active:scale-[0.98] transition-all"
              >
                Join Free Today
              </Link>
              <Link
                href="/events"
                className="px-7 py-3.5 rounded-full border border-[#123524]/20 bg-white text-[#123524] font-semibold text-sm hover:bg-[#C6E9D1]/40 transition-colors"
              >
                Browse Events
              </Link>
            </>
          )}
        </div>
      </section>

      {featuredSpotlight && (
        <GuestEventLoginModal
          isOpen={spotlightLoginOpen}
          onClose={() => setSpotlightLoginOpen(false)}
          event={featuredSpotlight}
        />
      )}
    </div>
  );
}
