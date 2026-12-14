'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Award,
  FileCheck2,
  CalendarDays,
  Ticket,
  ShieldAlert,
  History,
  MessageSquareHeart,
  Settings,
  LogOut,
  Shield,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowUpRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import BackButton from '../common/BackButton.js';

export const ADMIN_NAV_ITEMS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/organizers', label: 'Organizers', icon: Award },
  { href: '/admin/applications', label: 'Applications', icon: FileCheck2 },
  { href: '/admin/events', label: 'Events', icon: CalendarDays },
  { href: '/admin/bookings', label: 'Bookings', icon: Ticket },
  { href: '/admin/feedback', label: 'Feedback', icon: MessageSquareHeart },
  { href: '/admin/reports', label: 'Reports & Moderation', icon: ShieldAlert },
  { href: '/admin/logs', label: 'Moderation Logs', icon: History },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

function getActiveItem(pathname) {
  return (
    ADMIN_NAV_ITEMS.find((item) =>
      item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`)
    ) || ADMIN_NAV_ITEMS[0]
  );
}

function getInitials(name) {
  if (!name) return 'AD';
  const parts = String(name).trim().split(/\s+/);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : parts[0].slice(0, 2).toUpperCase();
}

export function AdminTopBar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const activeItem = getActiveItem(pathname);

  return (
    <header className="hidden lg:flex sticky top-0 z-20 bg-light-surface/95 backdrop-blur-sm border-b border-light-outline-variant px-8 py-4 items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        {pathname !== '/admin' && (
          <BackButton fallbackHref="/admin" label="Back" className="text-xs py-1 px-2 ml-0" />
        )}
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-primary/10 text-emerald-primary border border-emerald-primary/20">
          <Shield className="w-3.5 h-3.5" />
          Admin Only
        </span>
        <span className="text-light-outline-variant">/</span>
        <p className="text-sm font-semibold text-primary-20 truncate">{activeItem.label}</p>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant bg-light-surface-container text-xs font-semibold text-primary-20 hover:bg-primary-95 transition-colors"
        >
          <span>Member App</span>
          <ArrowUpRight className="w-3.5 h-3.5 text-primary-40" />
        </Link>

        <div className="flex items-center gap-2.5 pl-3 border-l border-light-outline-variant">
          {user?.profilePicture ? (
            <img
              src={user.profilePicture}
              alt={user.fullName || 'Admin'}
              className="w-8 h-8 rounded-full object-cover border border-light-outline-variant"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-deep-emerald text-light-on-primary text-xs font-bold flex items-center justify-center">
              {getInitials(user?.fullName)}
            </div>
          )}
          <div className="leading-tight">
            <p className="text-xs font-bold text-primary-20">{user?.fullName || 'Administrator'}</p>
            <p className="text-[11px] text-primary-40 capitalize">{user?.role || 'admin'}</p>
          </div>
        </div>
      </div>
    </header>
  );
}

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeItem = getActiveItem(pathname);

  const isActive = (item) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    router.replace('/login');
  };

  return (
    <>
      {/* Mobile / Tablet Top Header (Matches admin_dashboard_mobile) */}
      <div className="lg:hidden sticky top-0 z-30 bg-light-surface/95 backdrop-blur-sm border-b border-light-outline-variant px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open admin navigation"
            className="p-2 -ml-1 rounded-lg bg-light-surface-container border border-light-outline-variant text-primary-20 hover:bg-primary-95 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0 flex items-center gap-2">
            {pathname !== '/admin' && (
              <BackButton fallbackHref="/admin" label="Back" className="text-xs py-1 px-1.5 ml-0" />
            )}
            <div className="min-w-0">
              <p className="font-display text-sm font-extrabold text-primary-20 tracking-tight truncate">
                VIBEMEET Admin
              </p>
              <p className="text-[11px] text-primary-40 truncate">{activeItem.label}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-primary/10 text-emerald-primary border border-emerald-primary/20">
            <Shield className="w-3 h-3" />
            Admin Only
          </span>
          {user?.profilePicture ? (
            <img
              src={user.profilePicture}
              alt={user.fullName || 'Admin'}
              className="w-7 h-7 rounded-full object-cover border border-light-outline-variant"
            />
          ) : (
            <div className="w-7 h-7 rounded-full bg-deep-emerald text-light-on-primary text-[11px] font-bold flex items-center justify-center">
              {getInitials(user?.fullName)}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-primary-20/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-deep-emerald text-light-on-primary flex flex-col h-full shadow-2xl">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded bg-emerald-primary border border-white/20 flex items-center justify-center">
                  <Shield className="w-4 h-4 text-light-on-primary" />
                </div>
                <div>
                  <p className="font-display text-sm font-extrabold tracking-tight text-light-on-primary">
                    VIBEMEET
                  </p>
                  <p className="text-[11px] text-primary-95/70">Admin Console</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close admin navigation"
                className="p-1.5 rounded-lg text-primary-95/80 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {ADMIN_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-emerald-primary text-light-on-primary font-semibold'
                        : 'text-primary-95/80 hover:bg-white/10 hover:text-light-on-primary'
                    }`}
                  >
                    <Icon className="w-4 h-4 mr-3 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="p-3 border-t border-white/10 space-y-1.5">
              <Link
                href="/events"
                onClick={() => setMobileOpen(false)}
                className="w-full flex items-center px-3 py-2.5 rounded-lg text-sm font-medium text-primary-95/80 hover:bg-white/10 hover:text-light-on-primary transition-colors"
              >
                <ArrowUpRight className="w-4 h-4 mr-3 shrink-0" />
                <span>Member App</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center px-3 py-2.5 rounded-lg text-sm font-medium text-coral-95 hover:bg-white/10 transition-colors"
              >
                <LogOut className="w-4 h-4 mr-3 shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop Deep Emerald Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col shrink-0 bg-deep-emerald text-light-on-primary lg:sticky lg:top-0 lg:h-screen transition-all duration-200 border-r border-deep-emerald ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div
          className={`px-4 py-5 border-b border-white/10 flex items-center ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {!collapsed && (
            <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded bg-emerald-primary border border-white/20 flex items-center justify-center shrink-0">
                <Shield className="w-4 h-4 text-light-on-primary" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-extrabold tracking-tight text-light-on-primary">
                  VIBEMEET
                </p>
                <p className="text-[11px] text-primary-95/70 truncate">Admin Console</p>
              </div>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-primary-95/80 hover:bg-white/10 hover:text-light-on-primary transition-colors"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`flex items-center rounded-lg text-sm font-medium transition-colors ${
                  collapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2.5'
                } ${
                  active
                    ? 'bg-emerald-primary text-light-on-primary font-semibold'
                    : 'text-primary-95/80 hover:bg-white/10 hover:text-light-on-primary'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${collapsed ? '' : 'mr-3'}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1">
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Logout' : undefined}
            className={`w-full flex items-center rounded-lg text-sm font-medium text-coral-95 hover:bg-white/10 transition-colors ${
              collapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2.5'
            }`}
          >
            <LogOut className={`w-4 h-4 shrink-0 ${collapsed ? '' : 'mr-3'}`} />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;
