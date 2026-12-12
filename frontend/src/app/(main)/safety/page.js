'use client';

import React from 'react';
import Link from 'next/link';
import BackButton from '../../../components/common/BackButton.js';
import { QrCode, Lock, ShieldAlert, MapPin } from 'lucide-react';

export default function SafetyGuidelinesPage() {
  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-5 sm:gap-gutter-lg py-2 sm:py-gutter-md pb-12">
      <div>
        <div className="mb-3">
          <BackButton fallbackHref="/" label="Back to Home" />
        </div>
        <h1 className="font-headline text-headline-md sm:text-headline-lg text-charcoal-text">
          Community Safety Guidelines
        </h1>
        <p className="font-body text-body-md sm:text-body-lg text-light-on-surface-variant mt-2">
          Every VibeMeet activity is designed around real-world accountability, consent, and clear
          boundaries.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-gutter-lg">
        <section className="bg-light-surface-container border border-light-outline-variant rounded-lg p-5 sm:p-6 flex flex-col gap-3">
          <div className="w-10 h-10 rounded-md bg-sage-secondary text-deep-emerald flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="font-title text-title-md sm:text-title-lg text-charcoal-text">
            QR-Verified In-Person Attendance
          </h2>
          <p className="font-body text-body-sm sm:text-body-md text-light-on-surface-variant">
            Only members who attend in person and complete organizer QR check-in gain access to the
            24-hour post-event mixer.
          </p>
        </section>

        <section className="bg-light-surface-container border border-light-outline-variant rounded-lg p-5 sm:p-6 flex flex-col gap-3">
          <div className="w-10 h-10 rounded-md bg-sage-secondary text-deep-emerald flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="font-title text-title-md sm:text-title-lg text-charcoal-text">
            Private One-Way Tagging
          </h2>
          <p className="font-body text-body-sm sm:text-body-md text-light-on-surface-variant">
            One-way tags in the 24-hour mixer are never revealed. Private chat unlocks only when two
            attendees mutually tag each other.
          </p>
        </section>

        <section className="bg-light-surface-container border border-light-outline-variant rounded-lg p-5 sm:p-6 flex flex-col gap-3">
          <div className="w-10 h-10 rounded-md bg-sage-secondary text-deep-emerald flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="font-title text-title-md sm:text-title-lg text-charcoal-text">
            Reporting &amp; Blocking Controls
          </h2>
          <p className="font-body text-body-sm sm:text-body-md text-light-on-surface-variant">
            Members can block users or submit safety reports on events, hosts, or attendees at any
            time. Our moderation team reviews all reports confidentially.
          </p>
        </section>

        <section className="bg-light-surface-container border border-light-outline-variant rounded-lg p-5 sm:p-6 flex flex-col gap-3">
          <div className="w-10 h-10 rounded-md bg-sage-secondary text-deep-emerald flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="font-title text-title-md sm:text-title-lg text-charcoal-text">
            Public Venues &amp; 18+ Community
          </h2>
          <p className="font-body text-body-sm sm:text-body-md text-light-on-surface-variant">
            All VibeMeet members must be 18 or older. Activities take place in public parks, gyms,
            studios, and verified community venues.
          </p>
        </section>
      </div>

      <section
        id="contact-support"
        className="bg-sage-secondary border border-light-outline-variant rounded-xl p-5 sm:p-6 flex flex-col gap-2"
      >
        <h2 className="font-title text-title-md sm:text-title-lg text-deep-emerald">
          Need Help With Safety or Moderation?
        </h2>
        <p className="font-body text-body-sm sm:text-body-md text-charcoal-text">
          Use the Report button on any event page or post-event mixer to alert our moderation team
          immediately, manage blocked users in Profile settings, or track submitted reports from
          your Member Hub.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href="/events"
            className="px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-md transition-colors"
          >
            Explore Events
          </Link>
          <Link
            href="/dashboard"
            className="px-4 py-2 rounded-md border border-light-outline text-charcoal-text hover:bg-light-surface-container font-label text-label-md transition-colors"
          >
            Go to Member Hub
          </Link>
        </div>
      </section>
    </div>
  );
}
