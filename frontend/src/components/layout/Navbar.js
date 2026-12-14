'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '../../context/AuthContext.js';
import {
  Home,
  Compass,
  User,
  LogOut,
  Menu,
  X,
  Sparkles,
  Shield,
  CalendarDays,
  HeartHandshake,
  Bell,
  MessageSquare,
  HelpCircle,
} from 'lucide-react';
import VibeMeetLogo from '../common/VibeMeetLogo.js';
import NotificationBell from '../notifications/NotificationBell.js';

export function Navbar() {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = loading
    ? [
        { href: '/', label: 'Home', icon: Home, exact: true },
        { href: '/events', label: 'Explore Events', icon: Compass },
      ]
    : isAuthenticated
    ? [
        { href: '/', label: 'Home', icon: Home, exact: true },
        { href: '/events', label: 'Explore', icon: Compass },
        { href: '/dashboard', label: 'My Hub', icon: Sparkles },
        { href: '/matches', label: 'Matches', icon: HeartHandshake },
        { href: '/chat', label: 'Messages', icon: MessageSquare },
        ...(user?.role === 'organizer' || user?.role === 'admin'
          ? [{ href: '/organizer', label: 'Organizer', icon: CalendarDays }]
          : [{ href: '/become-organizer', label: 'Host Events', icon: CalendarDays }]),
        ...(user?.role === 'admin' ? [{ href: '/admin', label: 'Admin', icon: Shield }] : []),
      ]
    : [
        { href: '/', label: 'Home', icon: Home, exact: true },
        { href: '/events', label: 'Explore Events', icon: Compass },
        { href: '/#how-it-works', label: 'How It Works', icon: HelpCircle, anchorOnly: true },
      ];

  const isActive = (link) => {
    if (link.anchorOnly) return false;
    if (link.exact || link.href === '/') {
      return pathname === link.href;
    }
    return pathname === link.href || pathname.startsWith(`${link.href}/`);
  };

  const renderProfileAvatar = () => {
    if (user?.profilePicture) {
      return (
        <img
          src={user.profilePicture}
          alt={user.fullName || 'My Profile'}
          className="w-9 h-9 rounded-full object-cover border border-emerald-primary"
        />
      );
    }
    const initials = user?.fullName
      ? user.fullName
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part.charAt(0).toUpperCase())
          .join('')
      : null;

    return (
      <div className="w-9 h-9 rounded-full bg-sage-secondary border border-emerald-primary text-deep-emerald flex items-center justify-center font-label text-label-md font-bold">
        {initials || <User className="w-4 h-4" aria-hidden="true" />}
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-30 h-navbar-height bg-light-surface-container border-b border-light-outline-variant">
      <nav
        aria-label={isAuthenticated ? 'Member navigation' : 'Primary navigation'}
        className="max-w-7xl mx-auto h-full px-gutter-md sm:px-gutter-lg lg:px-gutter-xl flex items-center justify-between gap-gutter-md"
      >
        {/* Brand Lockup */}
        <Link href="/" className="shrink-0 focus:outline-none">
          <VibeMeetLogo />
        </Link>

        {/* Desktop Text Links matching HomepageDesktop & MemberHubDesktop */}
        <div
          className={`hidden md:flex items-center ${
            isAuthenticated ? 'gap-1' : 'gap-gutter-xs'
          }`}
        >
          {navLinks.map((link) => {
            const active = isActive(link);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3 py-2 rounded font-label text-label-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sage-secondary text-deep-emerald'
                    : 'text-light-on-surface-variant hover:text-charcoal-text hover:bg-sage-secondary'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        {/* Desktop User Account Actions */}
        <div className="hidden md:flex items-center gap-gutter-sm shrink-0">
          {loading ? (
            <div className="flex items-center gap-2.5" aria-busy="true" aria-label="Loading account menu">
              <div className="w-9 h-9 rounded-full bg-sage-secondary/70 animate-pulse" />
              <div className="w-20 h-8 rounded-md bg-sage-secondary/70 animate-pulse" />
            </div>
          ) : isAuthenticated ? (
            <div className="flex items-center gap-3">
              <NotificationBell />
              <Link
                href="/profile"
                aria-label="My Profile"
                title={user?.fullName || 'My Profile'}
                className={`rounded-full transition-shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary ${
                  pathname === '/profile' ? 'ring-2 ring-emerald-primary' : ''
                }`}
              >
                {renderProfileAvatar()}
              </Link>
              <button
                type="button"
                onClick={logout}
                aria-label="Sign out"
                title="Sign out"
                className="w-9 h-9 rounded-full flex items-center justify-center text-light-on-surface-variant hover:text-charcoal-text hover:bg-sage-secondary transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-gutter-sm">
              <Link
                href="/login"
                className="px-4 py-2 rounded-md text-charcoal-text hover:bg-sage-secondary font-label text-label-lg transition-colors"
              >
                Log In
              </Link>
              <Link
                href="/register"
                className="px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors"
              >
                Join Free
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Quick Actions & Menu Trigger matching HomepageMobile */}
        <div className="flex md:hidden items-center gap-2">
          {loading ? (
            <div className="w-9 h-9 rounded-full bg-sage-secondary/70 animate-pulse" aria-hidden="true" />
          ) : isAuthenticated ? (
            <>
              <NotificationBell />
              <Link
                href="/profile"
                aria-label="My Profile"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-full"
              >
                {renderProfileAvatar()}
              </Link>
            </>
          ) : (
            <Link
              href="/register"
              className="px-3 py-1.5 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-md transition-colors"
            >
              Join Free
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Open menu"
            aria-expanded={mobileMenuOpen}
            className="w-9 h-9 rounded-md border border-light-outline-variant flex items-center justify-center text-charcoal-text hover:bg-sage-secondary transition-colors"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-light-surface-container border-b border-light-outline-variant px-gutter-md py-3 flex flex-col gap-1 shadow-md">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const active = isActive(link);
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center px-3 py-2.5 rounded font-label text-label-lg transition-colors ${
                  active
                    ? 'bg-sage-secondary text-deep-emerald'
                    : 'text-charcoal-text hover:bg-sage-secondary'
                }`}
              >
                <Icon className="w-4 h-4 mr-3 shrink-0" aria-hidden="true" />
                {link.label}
              </Link>
            );
          })}

          {!loading && isAuthenticated && (
            <>
              <Link
                href="/notifications"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center px-3 py-2.5 rounded font-label text-label-lg transition-colors ${
                  pathname === '/notifications'
                    ? 'bg-sage-secondary text-deep-emerald'
                    : 'text-charcoal-text hover:bg-sage-secondary'
                }`}
              >
                <Bell className="w-4 h-4 mr-3 shrink-0" aria-hidden="true" />
                Notifications
              </Link>
              <Link
                href="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center px-3 py-2.5 rounded font-label text-label-lg transition-colors ${
                  pathname === '/profile'
                    ? 'bg-sage-secondary text-deep-emerald'
                    : 'text-charcoal-text hover:bg-sage-secondary'
                }`}
              >
                <User className="w-4 h-4 mr-3 shrink-0" aria-hidden="true" />
                My Profile
              </Link>
            </>
          )}

          <div className="pt-3 mt-1 border-t border-light-outline-variant">
            {loading ? (
              <div className="px-3 py-2 text-body-sm text-light-on-surface-variant">
                Loading account...
              </div>
            ) : isAuthenticated ? (
              <div className="flex items-center justify-between px-3 py-2">
                <div className="flex items-center space-x-2.5 min-w-0">
                  {renderProfileAvatar()}
                  <div className="min-w-0">
                    <p className="font-label text-label-lg text-charcoal-text truncate">
                      {user?.fullName}
                    </p>
                    <p className="text-body-sm text-light-on-surface-variant truncate">
                      {user?.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="inline-flex items-center px-3 py-1.5 rounded-md border border-light-error/30 text-light-error hover:bg-light-error-container font-label text-label-md shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2 rounded-md border border-light-outline text-charcoal-text hover:bg-sage-secondary font-label text-label-md text-center"
                >
                  Log In
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-md text-center"
                >
                  Join Free
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;
