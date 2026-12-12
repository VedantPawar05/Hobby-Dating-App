'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
import notificationService from '../../services/notification.service.js';
import { formatDateTime } from '../../utils/formatters.js';

function getNotificationIcon(type) {
  switch (type) {
    case 'mutual_match':
      return <HeartHandshake className="w-4 h-4 text-coral-20 shrink-0" />;
    case 'booking_confirmed':
      return <Calendar className="w-4 h-4 text-deep-emerald shrink-0" />;
    case 'booking_cancelled':
    case 'event_cancelled':
      return <Ban className="w-4 h-4 text-light-error shrink-0" />;
    case 'organizer_application_approved':
    case 'organizer_application_submitted':
      return <Award className="w-4 h-4 text-emerald-primary shrink-0" />;
    case 'organizer_application_rejected':
    case 'event_rejected':
    case 'admin_new_report':
    case 'admin_pending_event':
      return <ShieldAlert className="w-4 h-4 text-tertiary-20 shrink-0" />;
    case 'event_approved':
      return <Sparkles className="w-4 h-4 text-emerald-primary shrink-0" />;
    default:
      return <Bell className="w-4 h-4 text-emerald-primary shrink-0" />;
  }
}

export function NotificationBell() {
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);

  const fetchUnread = useCallback(async () => {
    try {
      const res = await notificationService.getUnreadCount();
      setUnreadCount(res?.data?.unreadCount || 0);
    } catch {
      // Ignore background unread polling errors
    }
  }, []);

  useEffect(() => {
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, [fetchUnread]);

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
        setNotifications(res?.data?.notifications || []);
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
        className="relative w-9 h-9 rounded-full flex items-center justify-center text-charcoal-text hover:bg-sage-secondary transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={isOpen}
      >
        <Bell className="w-5 h-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-coral-match text-coral-20 font-label text-[11px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-light-surface-container border border-light-outline-variant rounded-lg shadow-[0_16px_36px_-8px_rgba(23,35,31,0.14)] z-50 overflow-hidden flex flex-col max-h-[480px]">
          <div className="px-4 py-3 border-b border-light-outline-variant flex items-center justify-between bg-light-surface">
            <div className="flex items-center gap-2">
              <span className="font-title text-title-md text-charcoal-text">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-label-sm bg-coral-95 text-coral-20">
                  {unreadCount} new
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="font-label text-label-md text-light-primary hover:text-deep-emerald inline-flex items-center gap-1"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-light-outline-variant overflow-y-auto flex-1">
            {loading ? (
              <div className="p-6 text-center text-body-sm text-light-on-surface-variant">
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <Bell className="w-6 h-6 text-light-outline mx-auto" />
                <p className="font-title text-title-md text-charcoal-text">No notifications yet</p>
                <p className="text-body-sm text-light-on-surface-variant">
                  Updates on your bookings, matches, and hosting will appear here.
                </p>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif._id}
                  onClick={() => handleItemClick(notif)}
                  className={`p-3.5 flex items-start gap-3 cursor-pointer transition-colors ${
                    notif.isRead
                      ? 'bg-light-surface-container hover:bg-light-surface text-light-on-surface-variant'
                      : 'bg-sage-secondary/60 hover:bg-sage-secondary text-charcoal-text'
                  }`}
                >
                  <div className="p-2 rounded bg-light-surface-container border border-light-outline-variant mt-0.5 shrink-0">
                    {getNotificationIcon(notif.type)}
                  </div>

                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-label text-label-md text-charcoal-text truncate">
                        {notif.title}
                      </p>
                      {!notif.isRead && (
                        <span
                          className="w-2 h-2 rounded-full bg-coral-match shrink-0"
                          aria-label="Unread"
                        />
                      )}
                    </div>
                    <p className="text-body-sm text-light-on-surface-variant line-clamp-2 leading-relaxed">
                      {notif.message}
                    </p>
                    <p className="text-[11px] text-muted-text pt-0.5">
                      {formatDateTime(notif.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-2.5 border-t border-light-outline-variant bg-light-surface text-center">
            <Link
              href="/notifications"
              onClick={() => setIsOpen(false)}
              className="font-label text-label-md text-light-primary hover:text-deep-emerald inline-flex items-center gap-1"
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
