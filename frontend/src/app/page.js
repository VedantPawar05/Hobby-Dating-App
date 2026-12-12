'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Compass,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  HeartHandshake,
  CalendarCheck,
  QrCode,
  Clock,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { eventService } from '../services/event.service.js';
import EventCard from '../components/events/EventCard.js';
import EmptyState from '../components/common/EmptyState.js';
import ErrorState from '../components/common/ErrorState.js';
import { CardSkeleton } from '../components/common/LoadingState.js';
import { HERO_IMAGES } from '../constants/media.js';

export default function HomePage() {
  const { isAuthenticated } = useAuth();
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [eventsError, setEventsError] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const loadFeaturedEvents = useCallback(async () => {
    setLoading(true);
    setEventsError('');
    try {
      const res = await eventService.getEvents({ limit: 6 });
      setUpcomingEvents(res?.data?.events || []);
    } catch (err) {
      setEventsError(err?.message || 'Unable to load upcoming events right now.');
      setUpcomingEvents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFeaturedEvents();
  }, [loadFeaturedEvents]);

  return (
    <div className="bg-light-surface">
      {/* 1. Warm Lifestyle Hero (HomepageDesktop + HomepageMobile) */}
      <section className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg lg:px-gutter-xl py-gutter-lg lg:py-section">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-xl items-center">
          {/* Copy Column */}
          <div className="lg:col-span-6 flex flex-col items-start gap-gutter-md lg:gap-gutter-lg">
            <span className="inline-flex items-center gap-1.5 lg:gap-2 px-3 py-1 lg:px-3.5 lg:py-1.5 rounded-full bg-sage-secondary border border-light-outline-variant text-deep-emerald font-label text-label-sm lg:text-label-md">
              <Sparkles className="w-3.5 h-3.5 text-emerald-primary shrink-0" aria-hidden="true" />
              <span className="lg:hidden">Activity-First Discovery</span>
              <span className="hidden lg:inline">Activity-First Social Discovery</span>
            </span>

            <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-charcoal-text text-balance">
              Meet Real People Through the Things You Love.
            </h1>

            <p className="font-body text-body-md lg:text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
              Skip endless swiping. Discover local group runs, climbing sessions, and cooking
              workshops, verify attendance with a QR pass, and connect naturally in a private
              24-hour post-event mixer.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="w-full sm:w-auto flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 lg:gap-gutter-md">
              <Link
                href="/events"
                className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors"
              >
                <span>Explore Events</span>
                <ArrowRight className="hidden sm:inline w-4 h-4" aria-hidden="true" />
              </Link>

              {isAuthenticated ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-md bg-sage-secondary text-deep-emerald border border-light-outline-variant hover:bg-secondary-90 font-label text-label-lg transition-colors"
                >
                  <span>Go to My Hub</span>
                </Link>
              ) : (
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-md bg-sage-secondary text-deep-emerald border border-light-outline-variant hover:bg-secondary-90 font-label text-label-lg transition-colors"
                >
                  <span>Join Free</span>
                </Link>
              )}
            </div>

            {/* Desktop Trust Badges */}
            <div className="hidden sm:flex flex-wrap items-center gap-gutter-lg pt-2">
              <div className="flex items-center gap-2 text-charcoal-text">
                <Compass className="w-4 h-4 text-emerald-primary shrink-0" aria-hidden="true" />
                <span className="font-label text-label-md">10+ Activity Categories</span>
              </div>
              <div className="flex items-center gap-2 text-charcoal-text">
                <QrCode className="w-4 h-4 text-emerald-primary shrink-0" aria-hidden="true" />
                <span className="font-label text-label-md">QR-Verified Entry</span>
              </div>
              <div className="flex items-center gap-2 text-charcoal-text">
                <Lock className="w-4 h-4 text-emerald-primary shrink-0" aria-hidden="true" />
                <span className="font-label text-label-md">Private 24h Mixer</span>
              </div>
            </div>
          </div>

          {/* Right Lifestyle Image Card */}
          <div className="lg:col-span-6 w-full">
            <div className="relative rounded-lg lg:rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container lg:shadow-sm">
              {!heroImgFailed ? (
                <img
                  src={HERO_IMAGES.socialMeetup}
                  alt="Friends smiling and talking together over coffee at a community meetup"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-52 lg:h-96 object-cover object-center"
                />
              ) : (
                <div className="w-full h-52 lg:h-96 bg-gradient-to-br from-emerald-primary via-deep-emerald to-primary-10 p-6 flex flex-col justify-between text-white">
                  <span className="self-start px-3 py-1 rounded-full bg-white/15 font-label text-label-md">
                    Real Gatherings Nearby
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded bg-white/10 border border-white/20 p-3.5">
                      <p className="font-label text-label-sm text-primary-95">Step 1 · Book</p>
                      <p className="font-title text-title-md mt-0.5">5K Run &amp; Coffee</p>
                    </div>
                    <div className="rounded bg-white/10 border border-white/20 p-3.5">
                      <p className="font-label text-label-sm text-coral-90">Step 2 · Match</p>
                      <p className="font-title text-title-md mt-0.5">Private Mixer Chat</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Desktop caption footer */}
              <div className="hidden lg:flex p-4 bg-light-surface-container border-t border-light-outline-variant items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-sage-secondary text-deep-emerald flex items-center justify-center shrink-0">
                    <HeartHandshake className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-title text-title-md text-charcoal-text">
                      Mutual Matches Happen After You Show Up
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      One-way tags stay private. Chat unlocks only when both tag.
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-coral-95 text-coral-20 font-label text-label-sm shrink-0">
                  Verified
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Why VibeMeet (3 Highlights) */}
      <section className="md:bg-light-surface-container md:border-y md:border-light-outline-variant py-4 md:py-section">
        <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg lg:px-gutter-xl">
          <div className="max-w-2xl mb-3 md:mb-gutter-xl">
            <h2 className="font-headline text-headline-md md:text-headline-lg text-charcoal-text">
              Why VibeMeet
            </h2>
            <p className="hidden md:block font-body text-body-lg text-light-on-surface-variant mt-2">
              Built around shared experiences, real-world safety, and zero cold-swipe fatigue.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-gutter-lg items-stretch">
            <article className="bg-light-surface-container md:bg-light-surface border border-light-outline-variant rounded-lg p-4 md:p-6 flex md:flex-col items-start gap-3">
              <div className="md:w-11 md:h-11 md:rounded-md md:bg-sage-secondary text-emerald-primary md:text-deep-emerald flex items-center justify-center shrink-0 mt-0.5 md:mt-0">
                <Compass className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-0.5 md:gap-2">
                <h3 className="font-title text-title-md md:text-title-lg text-charcoal-text">
                  Activity-First Discovery
                </h3>
                <p className="font-body text-body-sm md:text-body-md text-light-on-surface-variant">
                  Browse curated runs, hikes, bouldering nights, and cooking classes tailored to
                  what you genuinely enjoy doing.
                </p>
              </div>
            </article>

            <article className="bg-light-surface-container md:bg-light-surface border border-light-outline-variant rounded-lg p-4 md:p-6 flex md:flex-col items-start gap-3">
              <div className="md:w-11 md:h-11 md:rounded-md md:bg-coral-95 text-coral-match md:text-coral-20 flex items-center justify-center shrink-0 mt-0.5 md:mt-0">
                <HeartHandshake className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-0.5 md:gap-2">
                <h3 className="font-title text-title-md md:text-title-lg text-charcoal-text">
                  Organic Connections
                </h3>
                <p className="font-body text-body-sm md:text-body-md text-light-on-surface-variant">
                  Meet face-to-face in a relaxed group setting first, then privately tag anyone you
                  clicked with during the 24-hour mixer.
                </p>
              </div>
            </article>

            <article className="bg-light-surface-container md:bg-light-surface border border-light-outline-variant rounded-lg p-4 md:p-6 flex md:flex-col items-start gap-3">
              <div className="md:w-11 md:h-11 md:rounded-md md:bg-sage-secondary text-emerald-primary md:text-deep-emerald flex items-center justify-center shrink-0 mt-0.5 md:mt-0">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-0.5 md:gap-2">
                <h3 className="font-title text-title-md md:text-title-lg text-charcoal-text">
                  Verified Hosts &amp; Real People
                </h3>
                <p className="font-body text-body-sm md:text-body-md text-light-on-surface-variant">
                  Every event is reviewed before publishing, hosts verify attendance via QR code,
                  and robust reporting tools keep spaces safe.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 3. How It Works (Exact 3 Steps) */}
      <section
        id="how-it-works"
        className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg lg:px-gutter-xl py-4 md:py-section"
      >
        <div className="max-w-2xl mb-3 md:mb-gutter-xl">
          <h2 className="font-headline text-headline-md md:text-headline-lg text-charcoal-text">
            How It Works
          </h2>
          <p className="hidden md:block font-body text-body-lg text-light-on-surface-variant mt-2">
            Three simple steps from finding an activity to starting a real conversation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-gutter-lg items-stretch">
          <div className="bg-light-surface-container border border-light-outline-variant rounded-lg p-4 md:p-6 flex flex-row md:flex-col items-center md:items-stretch gap-3">
            <div className="flex items-center justify-between shrink-0">
              <span className="px-2.5 md:px-3 py-1 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm md:text-label-md">
                <span className="md:hidden">1</span>
                <span className="hidden md:inline">Step 1</span>
              </span>
              <CalendarCheck
                className="hidden md:block w-5 h-5 text-emerald-primary"
                aria-hidden="true"
              />
            </div>
            <div>
              <h3 className="font-title text-title-md md:text-title-lg text-charcoal-text">
                <span className="md:hidden">Join Activity &amp; Get QR Pass</span>
                <span className="hidden md:inline">Join Activity</span>
              </h3>
              <p className="hidden md:block font-body text-body-md text-light-on-surface-variant mt-2">
                Pick an upcoming hobby meetup in your city and reserve your spot to receive your
                personal QR Check-In Pass.
              </p>
            </div>
          </div>

          <div className="bg-light-surface-container border border-light-outline-variant rounded-lg p-4 md:p-6 flex flex-row md:flex-col items-center md:items-stretch gap-3">
            <div className="flex items-center justify-between shrink-0">
              <span className="px-2.5 md:px-3 py-1 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm md:text-label-md">
                <span className="md:hidden">2</span>
                <span className="hidden md:inline">Step 2</span>
              </span>
              <QrCode className="hidden md:block w-5 h-5 text-emerald-primary" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-title text-title-md md:text-title-lg text-charcoal-text">
                <span className="md:hidden">QR Check-In at Venue</span>
                <span className="hidden md:inline">QR Check-In</span>
              </h3>
              <p className="hidden md:block font-body text-body-md text-light-on-surface-variant mt-2">
                Show up in person and have the verified organizer scan your QR pass. Only
                checked-in attendees can enter the mixer.
              </p>
            </div>
          </div>

          <div className="bg-light-surface-container border border-light-outline-variant rounded-lg p-4 md:p-6 flex flex-row md:flex-col items-center md:items-stretch gap-3">
            <div className="flex items-center justify-between shrink-0">
              <span className="px-2.5 md:px-3 py-1 rounded-full bg-tertiary-95 text-tertiary-20 font-label text-label-sm md:text-label-md">
                <span className="md:hidden">3</span>
                <span className="hidden md:inline">Step 3</span>
              </span>
              <Clock className="hidden md:block w-5 h-5 text-light-tertiary" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-title text-title-md md:text-title-lg text-charcoal-text">
                <span className="md:hidden">24-Hour Private Mixer</span>
                <span className="hidden md:inline">24-Hour Mixer</span>
              </h3>
              <p className="hidden md:block font-body text-body-md text-light-on-surface-variant mt-2">
                After the event wraps, privately tag people you&apos;d like to stay in touch
                with. Mutual tags unlock private chat.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Upcoming Events */}
      <section className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg lg:px-gutter-xl pt-4 pb-section">
        <div className="flex items-end justify-between gap-gutter-md mb-4 md:mb-gutter-lg">
          <div>
            <h2 className="font-headline text-headline-md md:text-headline-lg text-charcoal-text">
              Upcoming Events
            </h2>
            <p className="hidden md:block font-body text-body-md text-light-on-surface-variant mt-1">
              Community activities open for booking this week.
            </p>
          </div>
          <Link
            href="/events"
            className="md:hidden font-label text-label-md text-light-primary shrink-0"
          >
            See all →
          </Link>
          <Link
            href="/events"
            className="hidden md:inline-flex items-center gap-2 px-4 py-2 rounded-md bg-sage-secondary text-deep-emerald border border-light-outline-variant hover:bg-secondary-90 font-label text-label-lg transition-colors"
          >
            <span>Explore Events</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : eventsError ? (
          <ErrorState
            title="Could not load upcoming events"
            message={eventsError}
            onRetry={loadFeaturedEvents}
          />
        ) : upcomingEvents.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
            {upcomingEvents.map((event) => (
              <EventCard
                key={event._id}
                event={event}
                imageHeightClass="h-40 sm:h-48"
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Compass}
            title="No upcoming events yet"
            description="New community activities are reviewed daily. Explore the directory or check back soon!"
            actionLabel="Explore Events"
            onAction={() => window.location.assign('/events')}
          />
        )}
      </section>
    </div>
  );
}
