import React from 'react';
import Link from 'next/link';
import VibeMeetLogo from '../common/VibeMeetLogo.js';

export function Footer() {
  return (
    <footer className="bg-light-surface-container border-t border-light-outline-variant mt-auto">
      <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg lg:px-gutter-xl py-8 sm:py-section">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter-lg sm:gap-gutter-xl">
          {/* Brand Summary matching HomepageDesktop.html */}
          <div className="md:col-span-2 flex flex-col gap-3">
            <VibeMeetLogo />
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
              Activity-first social discovery. Show up for hobbies you love, check in via QR code,
              and connect through a private 24-hour mixer.
            </p>
          </div>

          {/* Platform Column */}
          <div className="flex flex-col gap-2.5">
            <h3 className="font-label text-label-md uppercase tracking-wider text-charcoal-text">
              Platform
            </h3>
            <Link href="/" className="text-body-md text-light-on-surface-variant hover:text-charcoal-text">
              Home
            </Link>
            <Link href="/events" className="text-body-md text-light-on-surface-variant hover:text-charcoal-text">
              Explore Events
            </Link>
            <Link href="/#how-it-works" className="text-body-md text-light-on-surface-variant hover:text-charcoal-text">
              How It Works
            </Link>
            <Link href="/login" className="text-body-md text-light-on-surface-variant hover:text-charcoal-text">
              Log In
            </Link>
            <Link href="/register" className="text-body-md text-light-on-surface-variant hover:text-charcoal-text">
              Join Free
            </Link>
          </div>

          {/* Community & Hosting Column */}
          <div className="flex flex-col gap-2.5">
            <h3 className="font-label text-label-md uppercase tracking-wider text-charcoal-text">
              Community
            </h3>
            <Link href="/dashboard" className="text-body-md text-light-on-surface-variant hover:text-charcoal-text">
              My Hub &amp; QR Passes
            </Link>
            <Link href="/matches" className="text-body-md text-light-on-surface-variant hover:text-charcoal-text">
              Mutual Matches
            </Link>
            <Link href="/become-organizer" className="text-body-md text-light-on-surface-variant hover:text-charcoal-text">
              Host an Activity
            </Link>
            <Link href="/events" className="text-body-md text-light-primary font-medium hover:underline">
              Browse Upcoming Gatherings
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
