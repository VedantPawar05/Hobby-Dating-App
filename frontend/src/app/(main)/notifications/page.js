'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  BellOff,
  Trash2,
  HeartHandshake,
  CalendarCheck,
  Award,
  ShieldAlert,
  Sparkles,
  Ban,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import ProtectedRoute from '../../../components/auth/ProtectedRoute.js';
import notificationService from '../../../services/notification.service.js';
import BackButton from '../../../components/common/BackButton.js';
import LoadingState from '../../../components/common/LoadingState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import EmptyState from '../../../components/common/EmptyState.js';
import PaginationBar from '../../../components/admin/PaginationBar.js';
import { formatDateTime } from '../../../utils/formatters.js';

function getNotificationIconBox(type) {
  switch (type) {
    case 'mutual_match':
      return {
        bg: 'bg-coral-95 text-coral-20',
        icon: <HeartHandshake className="w-5 h-5" aria-hidden="true" />,
      };
    case 'booking_confirmed':
      return {
        bg: 'bg-sage-secondary text-deep-emerald',
        icon: <CalendarCheck className="w-5 h-5" aria-hidden="true" />,
      };
    case 'booking_cancelled':
    case 'event_cancelled':
      return {
        bg: 'bg-light-error-container text-light-error',
        icon: <Ban className="w-5 h-5" aria-hidden="true" />,
      };
    case 'organizer_application_approved':
    case 'organizer_application_submitted':
      return {
        bg: 'bg-sage-secondary text-deep-emerald',
        icon: <Award className="w-5 h-5" aria-hidden="true" />,
      };
    case 'organizer_application_rejected':
    case 'event_rejected':
    case 'admin_new_report':
    case 'admin_pending_event':
      return {
        bg: 'bg-tertiary-95 text-tertiary-20',
        icon: <ShieldAlert className="w-5 h-5" aria-hidden="true" />,
      };
    case 'event_approved':
      return {
        bg: 'bg-primary-95 text-deep-emerald',
        icon: <Sparkles className="w-5 h-5" aria-hidden="true" />,
      };
    default:
      return {
        bg: 'bg-sage-secondary text-deep-emerald',
        icon: <Bell className="w-5 h-5" aria-hidden="true" />,
      };
  }
}

function NotificationsContent() {
  const router = useRouter();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'unread'
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(null);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 15 };
      if (filterTab === 'unread') {
        params.isRead = false;
      }
      const res = await notificationService.getNotifications(params);
      setNotifications(res?.data?.notifications || []);
      if (res?.data?.pagination) {
        setPagination(res.data.pagination);
      }
      if (typeof res?.data?.unreadCount === 'number') {
        setUnreadCount(res.data.unreadCount);
      }
    } catch (err) {
      setError(err.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [page, filterTab]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkAsRead = async (notificationId) => {
    try {
      await notificationService.markAsRead(notificationId);
      setNotifications((prev) =>
        prev.map((n) => (n._id === notificationId ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // Ignore
    }
  };

  const handleMarkAllAsRead = async () => {
    setActionLoading('read-all');
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(err.message || 'Failed to mark all as read.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (notificationId) => {
    setActionLoading(notificationId);
    try {
      await notificationService.deleteNotification(notificationId);
      setNotifications((prev) => prev.filter((n) => n._id !== notificationId));
      fetchNotifications();
    } catch (err) {
      setError(err.message || 'Failed to delete notification.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleNotificationClick = (notif) => {
    if (!notif.isRead) {
      handleMarkAsRead(notif._id);
    }
    if (notif.link) {
      router.push(notif.link);
    }
  };

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-4 sm:gap-gutter-md pb-12">
      <BackButton fallbackHref="/dashboard" label="Back to Hub" />

      {/* Header matching NotificationsDesktop & NotificationsMobile */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-md sm:text-headline-lg text-charcoal-text">
            Notifications
          </h1>
          <p className="hidden sm:block font-body text-body-md text-light-on-surface-variant mt-1">
            Stay informed about your event bookings, mutual matches, hosting updates, and platform
            activity.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllAsRead}
            disabled={actionLoading === 'read-all'}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-sage-secondary text-deep-emerald hover:bg-secondary-90 font-label text-label-md transition-colors disabled:opacity-50"
          >
            {actionLoading === 'read-all' && (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>Mark all as read</span>
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 pb-2 border-b border-light-outline-variant">
        <button
          type="button"
          onClick={() => {
            setFilterTab('all');
            setPage(1);
          }}
          className={`px-3.5 py-1.5 rounded-full font-label text-label-md transition-colors ${
            filterTab === 'all'
              ? 'bg-light-primary text-light-on-primary'
              : 'bg-sage-secondary text-charcoal-text hover:bg-secondary-90'
          }`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => {
            setFilterTab('unread');
            setPage(1);
          }}
          className={`px-3.5 py-1.5 rounded-full font-label text-label-md transition-colors inline-flex items-center gap-1.5 ${
            filterTab === 'unread'
              ? 'bg-light-primary text-light-on-primary'
              : 'bg-sage-secondary text-charcoal-text hover:bg-secondary-90'
          }`}
        >
          <span>Unread</span>
          {unreadCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold leading-none ${
                filterTab === 'unread'
                  ? 'bg-white/25 text-white'
                  : 'bg-coral-match text-coral-20'
              }`}
            >
              {unreadCount}
            </span>
          )}
        </button>
      </div>

      {loading ? (
        <LoadingState message="Loading your notifications..." />
      ) : error ? (
        <ErrorState
          title="Unable to load notifications"
          message={error}
          onRetry={fetchNotifications}
        />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={BellOff}
          title={filterTab === 'unread' ? "You're all caught up" : 'No notifications right now'}
          description={
            filterTab === 'unread'
              ? 'No unread notifications right now. Check back when you book activities or connect with attendees.'
              : 'You will receive updates about event registrations, QR passes, mutual matches, and host applications here.'
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {notifications.map((notif) => {
            const iconBox = getNotificationIconBox(notif.type);
            return (
              <article
                key={notif._id}
                className={`bg-light-surface-container rounded-lg p-4 flex items-start gap-3.5 transition-colors ${
                  notif.isRead
                    ? 'border border-light-outline-variant'
                    : 'border border-emerald-primary shadow-sm'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${iconBox.bg}`}
                >
                  {iconBox.icon}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-title text-title-md text-charcoal-text flex items-center gap-2 min-w-0">
                      <span className="truncate">{notif.title}</span>
                      {!notif.isRead && (
                        <span
                          className="w-2 h-2 rounded-full bg-coral-match shrink-0 inline-block"
                          aria-label="Unread"
                        />
                      )}
                    </p>
                    <span className="text-body-sm text-light-on-surface-variant shrink-0">
                      {formatDateTime(notif.createdAt)}
                    </span>
                  </div>

                  <p className="font-body text-body-sm sm:text-body-md text-light-on-surface-variant mt-0.5 leading-relaxed">
                    {notif.message}
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      {notif.link && (
                        <button
                          type="button"
                          onClick={() => handleNotificationClick(notif)}
                          className="font-label text-label-md text-light-primary hover:underline inline-flex items-center gap-1"
                        >
                          <span>Open details</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                      {!notif.isRead && (
                        <button
                          type="button"
                          onClick={() => handleMarkAsRead(notif._id)}
                          className="font-label text-label-md text-light-primary hover:underline"
                        >
                          Mark as read
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(notif._id)}
                      disabled={actionLoading === notif._id}
                      className="p-1.5 rounded text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container transition-colors"
                      title="Delete notification"
                      aria-label="Delete notification"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}

          <PaginationBar
            pagination={pagination}
            onPageChange={(nextPage) => setPage(nextPage)}
          />
        </div>
      )}
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <ProtectedRoute>
      <NotificationsContent />
    </ProtectedRoute>
  );
}
