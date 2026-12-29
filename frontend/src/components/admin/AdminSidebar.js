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
  ArrowLeftRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import BackButton from '../common/BackButton.js';
import VibeMeetLogo from '../common/VibeMeetLogo.js';
import AvatarPhoto from '../common/AvatarPhoto.js';

export const ADMIN_NAV_ITEMS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/organizers', label: 'Organizers', icon: Award },
  { href: '/admin/applications', label: 'Host Approvals', icon: FileCheck2 },
  { href: '/admin/events', label: 'Events', icon: CalendarDays },
  { href: '/admin/bookings', label: 'Bookings', icon: Ticket },
  { href: '/admin/feedback', label: 'Meetup Feedback', icon: MessageSquareHeart },
  { href: '/admin/reports', label: 'Safety Reports', icon: ShieldAlert },
  { href: '/admin/logs', label: 'Moderation Logs', icon: History },
  { href: '/admin/settings', label: 'Admin Settings', icon: Settings },
];

function getActiveItem(pathname) {
  return (
    ADMIN_NAV_ITEMS.find((item) =>
      item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`)
    ) || ADMIN_NAV_ITEMS[0]
  );
}

export function AdminTopBar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const router = useRouter();
  const activeItem = getActiveItem(pathname);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <header className="hidden lg:flex sticky top-0 z-20 bg-[#F8F5EE]/95 backdrop-blur-md border-b border-[#123524]/10 px-8 py-4 items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        {pathname !== '/admin' && <BackButton fallbackHref="/admin" label="Back" />}
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#C6E9D1] text-[#123524]">
          <Shield className="w-3.5 h-3.5" />
          Admin Console
        </span>
        <span className="text-[#123524]/25">/</span>
        <p className="font-display text-sm font-bold text-[#123524] truncate">{activeItem.label}</p>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#123524]/15 text-xs font-semibold text-[#123524] hover:bg-[#123524] hover:text-[#F8F5EE] transition-colors"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          <span>Member App</span>
        </Link>

        <div className="flex items-center gap-2.5 pl-3 border-l border-[#123524]/12">
          <AvatarPhoto
            src={user?.profilePicture}
            name={user?.fullName || 'Administrator'}
            sizeClass="w-8 h-8 text-xs"
            fallbackBgClass="bg-[#123524] text-[#B5F261]"
          />
          <div className="leading-tight">
            <p className="font-display text-xs font-bold text-[#123524]">
              {user?.fullName || 'Administrator'}
            </p>
            <p className="text-[11px] text-[#123524]/60 capitalize">{user?.role || 'admin'}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-xs font-semibold cursor-pointer transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Log Out</span>
        </button>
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

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const isActive = (item) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    router.replace('/login');
  };

  return (
    <>
      {/* Mobile / Tablet Admin Header matching AI Studio AdminWorkspace */}
      <div className="lg:hidden sticky top-0 z-30 bg-[#F8F5EE]/95 backdrop-blur-md border-b border-[#123524]/10 px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open admin navigation"
            className="p-2 rounded-full bg-white border border-[#123524]/15 text-[#123524] hover:bg-[#123524]/5 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0 flex items-center gap-2">
            <VibeMeetLogo size="sm" />
            <span className="text-xs font-bold text-[#123524]/70 truncate">
              · {activeItem.label}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/events"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#123524]/15 text-xs font-semibold text-[#123524]"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Member App</span>
          </Link>
          <AvatarPhoto
            src={user?.profilePicture}
            name={user?.fullName || 'Administrator'}
            sizeClass="w-8 h-8 text-xs"
            fallbackBgClass="bg-[#123524] text-[#B5F261]"
          />
        </div>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#0D261A]/65 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#123524] text-[#F8F5EE] flex flex-col h-full shadow-2xl p-4">
            <div className="pb-4 border-b border-white/15 flex items-center justify-between">
              <VibeMeetLogo inverted size="sm" subtitle="Admin Console" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close admin navigation"
                className="p-1.5 rounded-full text-[#F8F5EE]/80 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto py-4 space-y-1">
              {ADMIN_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#B5F261] text-[#123524] font-bold'
                        : 'text-[#F8F5EE]/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 mr-3 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="pt-3 border-t border-white/15 space-y-1.5">
              <Link
                href="/events"
                onClick={() => setMobileOpen(false)}
                className="w-full flex items-center px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-[#F8F5EE]/85 hover:bg-white/10 transition-colors"
              >
                <ArrowLeftRight className="w-4 h-4 mr-3 text-[#B5F261] shrink-0" />
                <span>Member App</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-[#F7BA89] hover:bg-white/10 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 mr-3 shrink-0" />
                <span>Log Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop Deep Forest Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col shrink-0 bg-[#123524] text-[#F8F5EE] lg:sticky lg:top-0 lg:h-screen transition-all duration-200 border-r border-white/10 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div
          className={`px-4 py-5 border-b border-white/15 flex items-center ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {!collapsed && (
            <Link href="/admin" className="min-w-0">
              <VibeMeetLogo inverted size="sm" subtitle="Admin Console" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-2 rounded-full text-[#F8F5EE]/75 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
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
                className={`flex items-center rounded-2xl text-xs font-semibold transition-colors ${
                  collapsed ? 'justify-center px-2 py-2.5' : 'px-3.5 py-2.5'
                } ${
                  active
                    ? 'bg-[#B5F261] text-[#123524] font-bold'
                    : 'text-[#F8F5EE]/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${collapsed ? '' : 'mr-3'}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/15 space-y-1">
          <Link
            href="/events"
            title={collapsed ? 'Member App' : undefined}
            className={`w-full flex items-center rounded-2xl text-xs font-semibold text-[#F8F5EE]/85 hover:bg-white/10 transition-colors ${
              collapsed ? 'justify-center px-2 py-2.5' : 'px-3.5 py-2.5'
            }`}
          >
            <ArrowLeftRight
              className={`w-4 h-4 text-[#B5F261] shrink-0 ${collapsed ? '' : 'mr-3'}`}
            />
            {!collapsed && <span>Member App</span>}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Log Out' : undefined}
            className={`w-full flex items-center rounded-2xl text-xs font-semibold text-[#F7BA89] hover:bg-white/10 transition-colors cursor-pointer ${
              collapsed ? 'justify-center px-2 py-2.5' : 'px-3.5 py-2.5'
            }`}
          >
            <LogOut className={`w-4 h-4 shrink-0 ${collapsed ? '' : 'mr-3'}`} />
            {!collapsed && <span>Log Out</span>}
          </button>
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;
