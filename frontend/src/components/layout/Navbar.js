'use client';

import React, { useState, useEffect } from 'react';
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
import AvatarPhoto from '../common/AvatarPhoto.js';
import NotificationBell from '../notifications/NotificationBell.js';

export function Navbar() {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Admin Console uses its dedicated sidebar & mobile top bar from AdminLayout
  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const navLinks = loading
    ? [
        { href: '/', label: 'Home', icon: Home, exact: true },
        { href: '/events', label: 'Explore Events', icon: Compass },
        { href: '/about', label: 'About', icon: HelpCircle },
      ]
    : isAuthenticated
    ? [
        { href: '/events', label: 'Explore', icon: Compass },
        { href: '/dashboard', label: 'My Hub', icon: Sparkles },
        { href: '/matches', label: 'Matches', icon: HeartHandshake },
        { href: '/chat', label: 'Chat', icon: MessageSquare },
        ...(user?.role === 'organizer' || user?.role === 'admin'
          ? [{ href: '/organizer', label: 'Organizer', icon: CalendarDays }]
          : [{ href: '/become-organizer', label: 'Host', icon: CalendarDays }]),
        ...(user?.role === 'admin' ? [{ href: '/admin', label: 'Admin', icon: Shield }] : []),
      ]
    : [
        { href: '/', label: 'Home', icon: Home, exact: true },
        { href: '/events', label: 'Explore Events', icon: Compass },
        { href: '/about', label: 'About', icon: HelpCircle },
        { href: '/faqs', label: 'FAQs', icon: HelpCircle },
      ];

  const isActive = (link) => {
    if (link.anchorOnly) return false;
    if (link.exact || link.href === '/') {
      return pathname === link.href;
    }
    return pathname === link.href || pathname.startsWith(`${link.href}/`);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#F8F5EE]/95 backdrop-blur-md border-b border-[#123524]/10">
      <nav
        aria-label={isAuthenticated ? 'Member navigation' : 'Primary navigation'}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4"
      >
        {/* Brand Lockup */}
        <Link href="/" className="shrink-0 focus:outline-none">
          <VibeMeetLogo />
        </Link>

        {/* Desktop Pill Navigation matching AI Studio Navbar */}
        <div className="hidden lg:flex items-center gap-1">
          {navLinks.map((link) => {
            const active = isActive(link);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3.5 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#123524] text-[#F8F5EE]'
                    : 'text-[#123524]/80 hover:text-[#123524] hover:bg-[#123524]/5'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        {/* Desktop Right Account / Auth Controls */}
        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          {loading ? (
            <div className="flex items-center gap-2.5" aria-busy="true" aria-label="Loading account menu">
              <div className="w-9 h-9 rounded-full bg-[#123524]/10 animate-pulse" />
              <div className="w-20 h-9 rounded-full bg-[#123524]/10 animate-pulse" />
            </div>
          ) : isAuthenticated ? (
            <div className="flex items-center gap-2.5">
              <NotificationBell />
              <Link
                href="/profile"
                aria-label="My Profile"
                title={user?.fullName || 'My Profile'}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  pathname === '/profile'
                    ? 'bg-[#123524] text-[#F8F5EE] border-[#123524]'
                    : 'bg-white border-[#123524]/15 text-[#123524] hover:border-[#123524]'
                }`}
              >
                <AvatarPhoto
                  src={user?.profilePicture}
                  name={user?.fullName || 'Member'}
                  sizeClass="w-6 h-6 text-[10px]"
                  fallbackBgClass="bg-[#B5F261] text-[#123524]"
                />
                <span className="max-w-[110px] truncate">{user?.fullName || 'Profile'}</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                aria-label="Log Out"
                title="Log Out"
                className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-full text-xs font-semibold text-[#123524]/80 hover:text-[#123524] hover:bg-[#123524]/8 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="h-9 inline-flex items-center px-4 rounded-full text-sm font-medium text-[#123524] hover:bg-[#123524]/5 transition-colors whitespace-nowrap"
              >
                Log In
              </Link>
              <Link
                href="/register"
                className="h-9 inline-flex items-center px-5 rounded-full text-sm font-semibold bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] transition-colors whitespace-nowrap shadow-sm"
              >
                Join Free
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Quick Controls & Drawer Trigger */}
        <div className="flex lg:hidden items-center gap-2">
          {loading ? (
            <div className="w-9 h-9 rounded-full bg-[#123524]/10 animate-pulse" aria-hidden="true" />
          ) : isAuthenticated ? (
            <>
              <NotificationBell />
              <Link
                href="/profile"
                aria-label="My Profile"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-full"
              >
                <AvatarPhoto
                  src={user?.profilePicture}
                  name={user?.fullName || 'Member'}
                  sizeClass="w-9 h-9 text-xs"
                  fallbackBgClass="bg-[#123524] text-[#B5F261]"
                />
              </Link>
            </>
          ) : (
            <Link
              href="/register"
              className="px-4 py-2 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-xs font-semibold transition-colors"
            >
              Join Free
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Open menu"
            aria-expanded={mobileMenuOpen}
            className="p-2 rounded-full border border-[#123524]/15 bg-white text-[#123524] hover:bg-[#123524]/5 transition-colors cursor-pointer"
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
        <div className="lg:hidden bg-[#F8F5EE] border-t border-[#123524]/10 px-4 py-4 space-y-2 shadow-lg">
          <div className="grid grid-cols-2 gap-2">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const active = isActive(link);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#123524] text-[#F8F5EE]'
                      : 'bg-white text-[#123524] border border-[#123524]/10 hover:bg-[#C6E9D1]/40'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{link.label}</span>
                </Link>
              );
            })}

            {!loading && isAuthenticated && (
              <>
                <Link
                  href="/notifications"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-colors ${
                    pathname === '/notifications'
                      ? 'bg-[#123524] text-[#F8F5EE]'
                      : 'bg-white text-[#123524] border border-[#123524]/10'
                  }`}
                >
                  <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Alerts</span>
                </Link>
                <Link
                  href="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-colors ${
                    pathname === '/profile'
                      ? 'bg-[#123524] text-[#F8F5EE]'
                      : 'bg-white text-[#123524] border border-[#123524]/10'
                  }`}
                >
                  <User className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>My Profile</span>
                </Link>
              </>
            )}
          </div>

          <div className="pt-3 border-t border-[#123524]/10">
            {loading ? (
              <p className="text-xs text-[#123524]/60 px-2">Loading account...</p>
            ) : isAuthenticated ? (
              <div className="flex items-center justify-between bg-white rounded-2xl p-3 border border-[#123524]/10">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarPhoto
                    src={user?.profilePicture}
                    name={user?.fullName || 'Member'}
                    sizeClass="w-9 h-9 text-xs"
                    fallbackBgClass="bg-[#B5F261] text-[#123524]"
                  />
                  <div className="min-w-0">
                    <p className="font-display text-xs font-bold text-[#123524] truncate">
                      {user?.fullName}
                    </p>
                    <p className="text-[11px] text-[#123524]/60 truncate">{user?.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FEE2E2] text-[#991B1B] text-xs font-bold shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Log Out</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 py-2.5 rounded-full border border-[#123524]/20 bg-white text-center text-sm font-semibold text-[#123524]"
                >
                  Log In
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 py-2.5 rounded-full bg-[#123524] text-center text-sm font-semibold text-[#F8F5EE]"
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
