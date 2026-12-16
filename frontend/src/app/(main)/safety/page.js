'use client';

import React from 'react';
import Link from 'next/link';
import BackButton from '../../../components/common/BackButton.js';
import { QrCode, Lock, ShieldAlert, MapPin, ShieldCheck, AlertTriangle } from 'lucide-react';

export default function SafetyGuidelinesPage() {
  const pillars = [
    {
      num: '01',
      bg: '#C6E9D1',
      icon: QrCode,
      title: 'QR-Verified Attendance Only',
      body: 'Every attendee must check in via their unique QR ticket on arrival. No anonymous drop-ins, and only checked-in guests enter the 24-Hour Mixer.',
    },
    {
      num: '02',
      bg: '#C5E0FD',
      icon: MapPin,
      title: 'Public Venues & 18+ Community',
      body: 'All VibeMeet members are 18+. Meetups happen exclusively in established public parks, sports courts, cafes, or studios.',
    },
    {
      num: '03',
      bg: '#FDE69A',
      icon: Lock,
      title: 'Consent-First 24-Hour Mixer',
      body: 'One-way tags remain 100% private. Private 1:1 chat unlocks only when two attendees mutually tag each other inside the 24-hour window.',
    },
    {
      num: '04',
      bg: '#C4BFF8',
      icon: ShieldAlert,
      title: 'Instant Blocking & Reporting',
      body: 'Block or report events, hosts, or chat messages in one tap. Blocked members immediately lose all visibility across mixers and chat.',
    },
  ];

  return (
    <div className="max-w-5xl mx-auto py-2 sm:py-6 space-y-10 pb-12">
      <div className="space-y-3">
        <BackButton fallbackHref="/" label="Back to Home" />
        <div className="pt-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#123524]/60">
            Trust &amp; Community Standards
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#123524] mt-0.5">
            Community Safety Guidelines
          </h1>
          <p className="text-sm sm:text-base text-[#123524]/75 mt-1 max-w-2xl">
            Real-world connection thrives when everyone feels respected, safe, and clearly heard.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {pillars.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <section
              key={pillar.num}
              className="rounded-3xl p-7 space-y-3"
              style={{ backgroundColor: pillar.bg }}
            >
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-2xl bg-[#123524] text-[#F8F5EE] flex items-center justify-center">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <span className="font-display text-2xl font-extrabold text-[#123524]/25 tabular-nums">
                  {pillar.num}
                </span>
              </div>
              <h2 className="font-display text-xl font-bold text-[#123524]">{pillar.title}</h2>
              <p className="text-sm text-[#123524]/80 leading-relaxed">{pillar.body}</p>
            </section>
          );
        })}
      </div>

      <section className="bg-[#123524] text-[#F8F5EE] rounded-[32px] p-7 sm:p-10 space-y-5">
        <div className="flex items-center gap-2.5 text-[#B5F261]">
          <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold">Zero-Tolerance Code of Conduct</h2>
        </div>
        <ul className="space-y-3 text-sm text-[#F8F5EE]/85 leading-relaxed list-disc pl-5">
          <li>
            Respect personal boundaries at all times. Harassment, pressure for contact details, or
            disrespectful behavior leads to permanent account removal.
          </li>
          <li>
            Honor your spot. Cancel bookings before event start time if your plans change so other
            community members can attend.
          </li>
          <li>
            Use the Report button on any event listing, attendee card, or chat conversation — our
            moderation queue reviews every submission confidentially.
          </li>
        </ul>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold hover:bg-[#C6F67F] transition-colors"
          >
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Contact Safety Team</span>
          </Link>
          <Link
            href="/events"
            className="px-6 py-3 rounded-full border border-white/25 text-[#F8F5EE] text-xs font-semibold hover:bg-white/10 transition-colors"
          >
            Explore Events
          </Link>
        </div>
      </section>
    </div>
  );
}
