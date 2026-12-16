'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  Compass,
  Heart,
  MapPin,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { eventService } from '../services/event.service.js';
import EventCard, { GuestEventLoginModal } from '../components/events/EventCard.js';
import EmptyState from '../components/common/EmptyState.js';
import ErrorState from '../components/common/ErrorState.js';
import { CardSkeleton } from '../components/common/LoadingState.js';
import { HERO_IMAGES, getEventCoverImage } from '../constants/media.js';
import { GUEST_SHOWCASE_EVENTS } from '../constants/showcaseEvents.js';
import { formatDateTime, formatPrice, getAvailableSlots } from '../utils/formatters.js';

const VIBE_CATEGORIES = [
  { label: 'Running', emoji: '🏃', bg: '#C6E9D1' },
  { label: 'Hiking', emoji: '🥾', bg: '#FDE69A' },
  { label: 'Badminton', emoji: '🏸', bg: '#C5E0FD' },
  { label: 'Football', emoji: '⚽', bg: '#C6E9D1' },
  { label: 'Cricket', emoji: '🏏', bg: '#FDE69A' },
  { label: 'Cycling', emoji: '🚴', bg: '#C4BFF8' },
  { label: 'Padel', emoji: '🎾', bg: '#C5E0FD' },
  { label: 'Climbing', emoji: '🧗', bg: '#F7BA89' },
  { label: 'Cooking', emoji: '🍳', bg: '#F6C5CC' },
  { label: 'Other', emoji: '✨', bg: '#C4BFF8' },
];

const COMMUNITY_TESTIMONIALS = [
  {
    id: 't1',
    activity: 'Sunday Morning Run',
    accentBg: '#C6E9D1',
    quote:
      'Moved cities for work and didn’t know anyone. Showed up for an easy 5K coffee run, checked in at the park, and stayed friends with half the pace group.',
    name: 'Ananya R.',
    roleAndCity: 'Product Designer · Bengaluru',
    outcome: '7 meetups attended · 4 connections',
    initials: 'AR',
  },
  {
    id: 't2',
    activity: 'Bouldering Social',
    accentBg: '#FDE69A',
    quote:
      'There’s zero weird dating-app small talk when you’re cheering someone on at a climbing wall. The 24-hour mixer keeps everyone respectful and intentional.',
    name: 'Kabir M.',
    roleAndCity: 'Architect · Mumbai',
    outcome: '5 meetups attended · 2 mutual matches',
    initials: 'KM',
  },
  {
    id: 't3',
    activity: 'Handmade Pasta Night',
    accentBg: '#C4BFF8',
    quote:
      'Small tables of ten make conversation effortless. One-way tags stayed private until two of us tapped yes after the evening wrapped.',
    name: 'Meera & Dev',
    roleAndCity: 'Community Members · Pune',
    outcome: 'Matched through Cooking Workshop',
    initials: 'MD',
  },
];

export default function HomePage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [eventsError, setEventsError] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [spotlightLoginOpen, setSpotlightLoginOpen] = useState(false);

  const loadFeaturedEvents = useCallback(async () => {
    setLoading(true);
    setEventsError('');
    try {
      const userCity = isAuthenticated && user?.city ? user.city.trim() : '';
      let eventsList = [];

      if (userCity) {
        const nearRes = await eventService.getEvents({ limit: 6, city: userCity });
        eventsList = nearRes?.data?.events || [];
      }

      if (eventsList.length < 3) {
        const allRes = await eventService.getEvents({ limit: 6 });
        const allEvents = allRes?.data?.events || [];
        if (eventsList.length === 0) {
          eventsList = allEvents;
        } else {
          const seenIds = new Set(eventsList.map((e) => String(e._id)));
          for (const evt of allEvents) {
            if (!seenIds.has(String(evt._id))) {
              eventsList.push(evt);
            }
          }
        }
      }

      setUpcomingEvents(eventsList);
    } catch (err) {
      setEventsError(err?.message || 'Unable to load upcoming events right now.');
      setUpcomingEvents([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user?.city]);

  useEffect(() => {
    if (!authLoading) {
      loadFeaturedEvents();
    }
  }, [authLoading, loadFeaturedEvents]);

  const isGuestShowcaseMode = !authLoading && !isAuthenticated && upcomingEvents.length === 0;
  const featuredSpotlight = upcomingEvents[0] || null;
  const visibleGridEvents = isGuestShowcaseMode ? GUEST_SHOWCASE_EVENTS : upcomingEvents.slice(0, 3);

  return (
    <div className="space-y-14 sm:space-y-20 pb-2 bg-[#F8F5EE]">
      {/* 1. HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-8">
        <div className="relative overflow-hidden rounded-3xl sm:rounded-[32px] bg-[#123524] text-[#F8F5EE] px-6 py-8 sm:px-10 sm:py-11 lg:px-14 lg:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-8 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[#B5F261] text-xs font-semibold tracking-wide">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Activity-First Social Discovery</span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-[50px] font-extrabold tracking-tight leading-[1.08] text-balance">
                Meet Real People Through <span className="text-[#B5F261]">Things You Love.</span>
              </h1>

              <p className="text-sm sm:text-base lg:text-lg text-[#F8F5EE]/80 max-w-xl leading-relaxed">
                No endless swiping. Discover curated runs, hikes, climbing nights, and workshops.
                Show up with QR-verified check-in, and connect naturally through the 24-hour
                post-event mixer.
              </p>

              {/* CTA Pair */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/events"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#B5F261] text-[#123524] font-bold text-sm hover:bg-[#C6F67F] transition-colors shadow-sm"
                >
                  <span>Explore Events</span>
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
                  <span>10+ curated hobby clubs</span>
                </div>
              </div>
            </div>

            {/* Right Visual Card */}
            <div className="lg:col-span-5 relative">
              <div className="relative rounded-3xl overflow-hidden bg-[#1D4E35] border border-white/15 shadow-2xl h-[300px] sm:h-[360px]">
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
                      <span>{featuredSpotlight.category || 'Upcoming Activity'}</span>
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

      {/* 2. PICK YOUR VIBE CATEGORY STRIP */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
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

        <div className="flex flex-wrap gap-2.5">
          {VIBE_CATEGORIES.map((cat) => (
            <Link
              key={cat.label}
              href={`/events?category=${encodeURIComponent(cat.label)}`}
              className="group inline-flex items-center gap-2 pl-2 pr-3.5 py-1.5 rounded-full bg-white border border-[#123524]/12 hover:border-[#123524] hover:shadow-xs transition-all text-sm font-medium text-[#123524]"
            >
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-xs"
                style={{ backgroundColor: cat.bg }}
              >
                {cat.emoji}
              </span>
              <span>{cat.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. MORE THAN MEETING — 3 NUMBERED PASTEL VALUE PILLARS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/55">
            Why VibeMeet
          </p>
          <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#123524] mt-0.5 text-balance">
            More Than Meeting. It&apos;s About Doing.
          </h2>
          <p className="text-sm sm:text-base text-[#123524]/75 mt-2 leading-relaxed">
            Built around shared activities, in-person safety, and natural chemistry without endless
            screen fatigue.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <article className="rounded-3xl bg-[#C4BFF8] p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-2xl bg-[#123524] text-[#F8F5EE] flex items-center justify-center">
                <Compass className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="font-display text-xl font-extrabold text-[#123524]/25 tabular-nums">
                01
              </span>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#123524]">
                Activity-First Discovery
              </h3>
              <p className="text-sm text-[#123524]/80 leading-relaxed">
                Start with real-world runs, bouldering nights, hikes, and workshops you genuinely
                want on your calendar.
              </p>
            </div>
          </article>

          <article className="rounded-3xl bg-[#FDE69A] p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-2xl bg-[#123524] text-[#F8F5EE] flex items-center justify-center">
                <Heart className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="font-display text-xl font-extrabold text-[#123524]/25 tabular-nums">
                02
              </span>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#123524]">
                Organic Connections
              </h3>
              <p className="text-sm text-[#123524]/80 leading-relaxed">
                Shared activity turns first introductions effortless. Private one-way tags stay
                invisible unless you both mutually tag each other.
              </p>
            </div>
          </article>

          <article className="rounded-3xl bg-[#C5E0FD] p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-2xl bg-[#123524] text-[#F8F5EE] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="font-display text-xl font-extrabold text-[#123524]/25 tabular-nums">
                03
              </span>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#123524]">
                Verified Hosts &amp; Real People
              </h3>
              <p className="text-sm text-[#123524]/80 leading-relaxed">
                Every event listing is reviewed before going live, hosts verify attendance via QR
                ticket, and safety reports protect every community meetup.
              </p>
            </div>
          </article>
        </div>
      </section>

      {/* 4. HOW IT WORKS — DEEP FOREST 3-STEP JOURNEY */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl sm:rounded-[32px] bg-[#123524] text-[#F8F5EE] p-6 sm:p-10 lg:p-12 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#B5F261] text-[#123524] text-[11px] font-extrabold uppercase tracking-wider">
                3-Step Journey
              </span>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold mt-2.5">
                How VibeMeet Works
              </h2>
              <p className="text-sm sm:text-base text-[#F8F5EE]/80 mt-1.5">
                Discover an activity, check in with your QR ticket on-site, and connect privately
                afterward.
              </p>
            </div>
            <Link
              href="/events"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B5F261] text-[#123524] font-bold text-sm hover:bg-[#C6F67F] transition-colors self-start md:self-auto"
            >
              <span>Browse Live Meetups</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-3xl bg-[#F8F5EE] text-[#123524] p-6 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-[#C6E9D1] text-[#123524] text-xs font-extrabold">
                  Step 01
                </span>
                <Compass className="w-5 h-5 text-[#123524]" aria-hidden="true" />
              </div>
              <h3 className="font-display text-lg font-bold">Join an Activity</h3>
              <p className="text-sm text-[#123524]/75 leading-relaxed">
                Pick a run, climbing night, padel rally, or dinner table near you and reserve your
                spot cleanly online.
              </p>
            </div>

            <div className="rounded-3xl bg-[#F8F5EE] text-[#123524] p-6 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-[#FDE69A] text-[#123524] text-xs font-extrabold">
                  Step 02
                </span>
                <QrCode className="w-5 h-5 text-[#123524]" aria-hidden="true" />
              </div>
              <h3 className="font-display text-lg font-bold">QR Check-In</h3>
              <p className="text-sm text-[#123524]/75 leading-relaxed">
                Show your QR ticket pass at the venue so the organizer can verify your real-world
                attendance.
              </p>
            </div>

            <div className="rounded-3xl bg-[#F8F5EE] text-[#123524] p-6 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-[#C4BFF8] text-[#123524] text-xs font-extrabold">
                  Step 03
                </span>
                <Sparkles className="w-5 h-5 text-[#123524]" aria-hidden="true" />
              </div>
              <h3 className="font-display text-lg font-bold">24-Hour Mixer</h3>
              <p className="text-sm text-[#123524]/75 leading-relaxed">
                After the meetup ends, checked-in guests enter a private 24-hour mixer. Only mutual
                tags unlock 1:1 chat.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. UPCOMING LIVE EVENTS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#123524]">
              Find Your Next Experience
            </h2>
            <p className="text-sm sm:text-base text-[#123524]/75 mt-1">
              There&apos;s always something new to try and someone new to meet.
            </p>
          </div>
          <Link
            href="/events"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#123524] text-[#F8F5EE] text-xs font-semibold hover:bg-[#1C4D35] transition-colors"
          >
            <span>Explore Events</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, idx) => (
              <CardSkeleton key={idx} />
            ))}
          </div>
        ) : eventsError && isAuthenticated ? (
          <ErrorState
            title="Could not load upcoming events"
            message={eventsError}
            onRetry={loadFeaturedEvents}
          />
        ) : visibleGridEvents.length === 0 ? (
          <EmptyState
            icon={Compass}
            title="No upcoming events published yet"
            description="New approved community activities are added regularly. Check past meetups or become a host!"
            actionLabel="Browse Event Directory"
            onAction={() => {
              window.location.href = '/events';
            }}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {visibleGridEvents.map((evt) => (
              <EventCard key={evt._id} event={evt} />
            ))}
          </div>
        )}
      </section>

      {/* 6. COMMUNITY STORIES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/55">
            Community Stories
          </p>
          <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#123524] mt-0.5">
            Real People, Offline Moments
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {COMMUNITY_TESTIMONIALS.map((item) => (
            <blockquote
              key={item.id}
              className="bg-white rounded-3xl border border-[#123524]/12 p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3.5">
                <span
                  className="inline-block px-3 py-1 rounded-full text-xs font-semibold text-[#123524]"
                  style={{ backgroundColor: item.accentBg }}
                >
                  {item.activity}
                </span>
                <p className="text-sm text-[#123524]/85 leading-relaxed">
                  &ldquo;{item.quote}&rdquo;
                </p>
              </div>

              <footer className="pt-4 border-t border-[#123524]/10 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#123524] text-[#B5F261] font-display text-xs font-bold flex items-center justify-center shrink-0">
                  {item.initials}
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[#123524] truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-[#123524]/65 truncate">{item.roleAndCity}</p>
                  <p className="text-[11px] font-medium text-[#123524]/80 mt-0.5 tabular-nums">
                    {item.outcome}
                  </p>
                </div>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>

      {/* 7. CITRUS CLOSING CTA BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl sm:rounded-[32px] bg-[#F7BA89] p-7 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div
            className="absolute -bottom-20 right-12 w-56 h-56 rounded-full bg-[#F58FA3]/55 pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute -top-16 right-48 w-44 h-44 rounded-full bg-[#FDE69A]/45 pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative max-w-xl">
            <h2 className="font-display text-2xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-[#123524] leading-[1.08] text-balance">
              Less Swiping. More Living.
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[#123524]/80">
              Find an activity you&apos;d do anyway, and meet people who&apos;d do it with you.
            </p>
          </div>

          <div className="relative flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <Link
              href="/events"
              className="px-6 py-3 rounded-full bg-[#123524] text-[#F8F5EE] font-semibold text-sm hover:bg-[#1C4D35] transition-colors text-center whitespace-nowrap"
            >
              Explore Events
            </Link>
            {isAuthenticated ? (
              <Link
                href="/become-organizer"
                className="px-6 py-3 rounded-full border border-[#123524] text-[#123524] font-semibold text-sm hover:bg-[#123524]/10 transition-colors text-center whitespace-nowrap"
              >
                Host a Meetup
              </Link>
            ) : (
              <Link
                href="/register"
                className="px-6 py-3 rounded-full border border-[#123524] text-[#123524] font-semibold text-sm hover:bg-[#123524]/10 transition-colors text-center whitespace-nowrap"
              >
                Join Free Today
              </Link>
            )}
          </div>
        </div>
      </section>

      <GuestEventLoginModal
        isOpen={spotlightLoginOpen}
        onClose={() => setSpotlightLoginOpen(false)}
        event={featuredSpotlight}
      />
    </div>
  );
}
