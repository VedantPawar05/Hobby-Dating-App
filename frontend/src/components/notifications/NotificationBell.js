'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import {
  Bell,
  CheckCheck,
  HeartHandshake,
  Calendar,
  Award,
  ShieldAlert,
  Sparkles,
  Ban,
  ArrowRight,
} from 'lucide-react';
import notificationService, {
  normalizeNotification,
} from '../../services/notification.service.js';
import { formatDateTime } from '../../utils/formatters.js';

function getNotificationIcon(type) {
  switch (type) {
    case 'mutual_match':
      return <HeartHandshake className="w-4 h-4 text-[#991B1B] shrink-0" />;
    case 'booking_confirmed':
      return <Calendar className="w-4 h-4 text-[#123524] shrink-0" />;
    case 'booking_cancelled':
    case 'event_cancelled':
      return <Ban className="w-4 h-4 text-[#BA1A1A] shrink-0" />;
    case 'organizer_application_approved':
    case 'organizer_application_submitted':
      return <Award className="w-4 h-4 text-[#123524] shrink-0" />;
    case 'organizer_application_rejected':
    case 'event_rejected':
    case 'admin_new_report':
    case 'admin_pending_event':
      return <ShieldAlert className="w-4 h-4 text-[#9A5114] shrink-0" />;
    case 'event_approved':
      return <Sparkles className="w-4 h-4 text-[#123524] shrink-0" />;
    default:
      return <Bell className="w-4 h-4 text-[#123524] shrink-0" />;
  }
}

export function NotificationBell({ enablePolling = true }) {
  const router = useRouter();
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  const syncUnreadCount = useCallback((count) => {
    setUnreadCount(count);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('vibemeet:unread-count', { detail: { count } }));
    }
  }, []);

  const fetchUnread = useCallback(async () => {
    try {
      const res = await notificationService.getUnreadCount();
      syncUnreadCount(res?.data?.unreadCount || 0);
    } catch {
      // Ignore background unread polling errors
    }
  }, [syncUnreadCount]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onUnreadSync = (e) => {
      if (typeof e?.detail?.count === 'number') {
        setUnreadCount(e.detail.count);
      }
    };
    window.addEventListener('vibemeet:unread-count', onUnreadSync);
    return () => window.removeEventListener('vibemeet:unread-count', onUnreadSync);
  }, []);

  useEffect(() => {
    if (!enablePolling) return undefined;
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, [enablePolling, fetchUnread]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleToggle = async () => {
    const nextState = !isOpen;
    setIsOpen(nextState);

    if (nextState) {
      setLoading(true);
      try {
        const res = await notificationService.getNotifications({ limit: 5 });
        setNotifications((res?.data?.notifications || []).map(normalizeNotification));
        if (typeof res?.data?.unreadCount === 'number') {
          setUnreadCount(res.data.unreadCount);
        }
      } catch {
        // Handle gracefully
      } finally {
        setLoading(false);
      }
    }
  };

  const handleItemClick = async (notif) => {
    if (!notif.isRead) {
      try {
        await notificationService.markAsRead(notif._id);
        setNotifications((prev) =>
          prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Continue navigation regardless
      }
    }

    setIsOpen(false);
    if (notif.link) {
      router.push(notif.link);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={handleToggle}
        className="relative w-9 h-9 rounded-full bg-white border border-[#123524]/15 flex items-center justify-center text-[#123524] hover:bg-[#123524] hover:text-[#F8F5EE] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#123524]"
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={isOpen}
      >
        <Bell className="w-4 h-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B5F261] text-[#123524] border border-[#123524]/20 text-[10px] font-extrabold tabular-nums flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-[#123524]/15 rounded-3xl shadow-2xl z-50 overflow-hidden flex flex-col max-h-[480px]">
          <div className="px-5 py-3.5 border-b border-[#123524]/10 flex items-center justify-between bg-[#F8F5EE]">
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold text-[#123524]">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#B5F261] text-[#123524] tabular-nums">
                  {unreadCount} new
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs font-bold text-[#123524] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-[#123524]/8 overflow-y-auto flex-1">
            {loading ? (
              <div className="p-6 text-center text-xs text-[#123524]/65">
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Bell className="w-6 h-6 text-[#123524]/30 mx-auto" />
                <p className="font-display text-sm font-bold text-[#123524]">No notifications yet</p>
                <p className="text-xs text-[#123524]/65">
                  Updates on your bookings, matches, and hosting will appear here.
                </p>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif._id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleItemClick(notif)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleItemClick(notif);
                    }
                  }}
                  className={`p-4 flex items-start gap-3 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#123524] ${
                    notif.isRead
                      ? 'bg-white hover:bg-[#F8F5EE]/70 text-[#123524]/70'
                      : 'bg-[#C6E9D1]/35 hover:bg-[#C6E9D1]/55 text-[#123524]'
                  }`}
                >
                  <div className="p-2 rounded-2xl bg-[#F8F5EE] border border-[#123524]/10 mt-0.5 shrink-0">
                    {getNotificationIcon(notif.type)}
                  </div>

                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display text-xs font-bold text-[#123524] truncate">
                        {notif.title}
                      </p>
                      {!notif.isRead && (
                        <span
                          className="w-2 h-2 rounded-full bg-[#123524] shrink-0"
                          aria-label="Unread"
                        />
                      )}
                    </div>
                    <p className="text-xs text-[#123524]/75 line-clamp-2 leading-relaxed">
                      {notif.message}
                    </p>
                    <p className="text-[11px] text-[#123524]/50 pt-0.5">
                      {formatDateTime(notif.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-3 border-t border-[#123524]/10 bg-[#F8F5EE] text-center">
            <Link
              href="/notifications"
              onClick={() => setIsOpen(false)}
              className="text-xs font-bold text-[#123524] hover:underline inline-flex items-center gap-1"
            >
              <span>View all notifications</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationBell;
