'use client';

import React from 'react';
import Link from 'next/link';
import BackButton from '../../../components/common/BackButton.js';
import { ArrowRight, Compass, HeartHandshake, QrCode, ShieldCheck } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto py-2 sm:py-6 space-y-10 pb-12">
      <div className="space-y-3">
        <BackButton fallbackHref="/" label="Back to Home" />
        <div className="pt-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#123524]/60">Our Story</p>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-[#123524] mt-0.5 text-balance">
            Built for people tired of profiles and small talk.
          </h1>
          <p className="text-base text-[#123524]/75 mt-2 max-w-2xl leading-relaxed">
            VibeMeet puts real-world activities first. Show up for hobbies you already love, verify
            attendance with a quick QR scan, and decide afterward who you genuinely clicked with.
          </p>
        </div>
      </div>

      {/* Stats Strip */}
      <section className="rounded-[32px] bg-[#123524] text-[#F8F5EE] p-8 sm:p-10 grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div>
          <p className="font-display text-3xl font-extrabold text-[#B5F261]">10+</p>
          <p className="text-xs sm:text-sm text-[#F8F5EE]/75 mt-1">
            Curated sport, outdoor, creative, and culinary activity categories
          </p>
        </div>
        <div>
          <p className="font-display text-3xl font-extrabold text-[#B5F261]">100%</p>
          <p className="text-xs sm:text-sm text-[#F8F5EE]/75 mt-1">
            Private one-way tags — chat unlocks strictly on mutual match
          </p>
        </div>
        <div>
          <p className="font-display text-3xl font-extrabold text-[#B5F261]">24 Hours</p>
          <p className="text-xs sm:text-sm text-[#F8F5EE]/75 mt-1">
            Consent-first post-event mixer open exclusively to QR-checked-in guests
          </p>
        </div>
      </section>

      {/* Three Pastel Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-3xl bg-[#C6E9D1] p-7 space-y-3">
          <div className="w-10 h-10 rounded-2xl bg-[#123524] text-[#F8F5EE] flex items-center justify-center">
            <Compass className="w-5 h-5" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#123524]">Shared Purpose</h2>
          <p className="text-sm text-[#123524]/80 leading-relaxed">
            Running a 5K, rallying on a badminton court, or kneading pasta makes first conversations
            feel natural and pressure-free.
          </p>
        </div>

        <div className="rounded-3xl bg-[#FDE69A] p-7 space-y-3">
          <div className="w-10 h-10 rounded-2xl bg-[#123524] text-[#F8F5EE] flex items-center justify-center">
            <QrCode className="w-5 h-5" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#123524]">Verified Attendance</h2>
          <p className="text-sm text-[#123524]/80 leading-relaxed">
            Organizers verify every attendee at the meetup via QR ticket, ensuring only real people
            who showed up participate in post-event matching.
          </p>
        </div>

        <div className="rounded-3xl bg-[#C4BFF8] p-7 space-y-3">
          <div className="w-10 h-10 rounded-2xl bg-[#123524] text-[#F8F5EE] flex items-center justify-center">
            <HeartHandshake className="w-5 h-5" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#123524]">Privacy First</h2>
          <p className="text-sm text-[#123524]/80 leading-relaxed">
            Tag who you connected with for friendships or dating after the session. Unmatched tags
            stay completely confidential forever.
          </p>
        </div>
      </div>

      {/* Bottom CTA */}
      <div className="rounded-3xl bg-white border border-[#123524]/12 p-7 sm:p-9 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold text-[#123524]">
            Want to lead a local hobby group?
          </h2>
          <p className="text-sm text-[#123524]/75">
            Apply to become a vetted VibeMeet organizer and host activities in your city.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/become-organizer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold hover:bg-[#C6F67F]"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Become a Host</span>
          </Link>
          <Link
            href="/events"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#123524] text-[#F8F5EE] text-xs font-semibold hover:bg-[#1C4D35]"
          >
            <span>Explore Events</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
