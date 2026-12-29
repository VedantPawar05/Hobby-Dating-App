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
import notificationService, {
  normalizeNotification,
} from '../../../services/notification.service.js';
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
        bg: 'bg-[#F6C5CC] text-[#123524]',
        icon: <HeartHandshake className="w-5 h-5" aria-hidden="true" />,
      };
    case 'booking_confirmed':
      return {
        bg: 'bg-[#B5F261] text-[#123524]',
        icon: <CalendarCheck className="w-5 h-5" aria-hidden="true" />,
      };
    case 'booking_cancelled':
    case 'event_cancelled':
      return {
        bg: 'bg-[#FEE2E2] text-[#991B1B]',
        icon: <Ban className="w-5 h-5" aria-hidden="true" />,
      };
    case 'organizer_application_approved':
    case 'organizer_application_submitted':
      return {
        bg: 'bg-[#C6E9D1] text-[#123524]',
        icon: <Award className="w-5 h-5" aria-hidden="true" />,
      };
    case 'organizer_application_rejected':
    case 'event_rejected':
    case 'admin_new_report':
    case 'admin_pending_event':
      return {
        bg: 'bg-[#FDE69A] text-[#123524]',
        icon: <ShieldAlert className="w-5 h-5" aria-hidden="true" />,
      };
    case 'event_approved':
      return {
        bg: 'bg-[#C6E9D1] text-[#123524]',
        icon: <Sparkles className="w-5 h-5" aria-hidden="true" />,
      };
    default:
      return {
        bg: 'bg-[#C5E0FD] text-[#123524]',
        icon: <Bell className="w-5 h-5" aria-hidden="true" />,
      };
  }
}

function NotificationsContent() {
  const router = useRouter();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filterTab, setFilterTab] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(null);
  const [waitlistSubs, setWaitlistSubs] = useState([]);
  const [removingSubId, setRemovingSubId] = useState(null);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 15 };
      if (filterTab === 'unread') {
        params.isRead = false;
      }
      const res = await notificationService.getNotifications(params);
      setNotifications((res?.data?.notifications || []).map(normalizeNotification));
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

  useEffect(() => {
    notificationService
      .getWaitlistSubscriptions()
      .then((res) => {
        setWaitlistSubs(res?.data?.subscriptions || []);
      })
      .catch(() => {});
  }, []);

  const handleUnsubscribeWaitlist = async (subId) => {
    if (!subId || removingSubId) return;
    setRemovingSubId(subId);
    try {
      await notificationService.unsubscribeWaitlist(subId);
      setWaitlistSubs((prev) => prev.filter((s) => s._id !== subId));
    } catch {
      // Keep current list on transient error
    } finally {
      setRemovingSubId(null);
    }
  };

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
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      <BackButton fallbackHref="/dashboard" label="Back to Hub" />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#123524]/60">Activity Feed</p>
          <h1 className="font-display text-3xl font-extrabold text-[#123524] mt-0.5">
            Notifications
          </h1>
          <p className="text-sm text-[#123524]/70 mt-1">
            Bookings, mutual matches, hosting updates, and moderation alerts.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllAsRead}
            disabled={actionLoading === 'read-all'}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            {actionLoading === 'read-all' && (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setFilterTab('all');
            setPage(1);
          }}
          className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
            filterTab === 'all'
              ? 'bg-[#123524] text-[#F8F5EE]'
              : 'bg-white border border-[#123524]/15 text-[#123524]'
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
          className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
            filterTab === 'unread'
              ? 'bg-[#123524] text-[#F8F5EE]'
              : 'bg-white border border-[#123524]/15 text-[#123524]'
          }`}
        >
          <span>Unread</span>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold leading-none bg-[#B5F261] text-[#123524] tabular-nums">
              {unreadCount}
            </span>
          )}
        </button>
      </div>

      {waitlistSubs.length > 0 && (
        <section className="bg-white border border-[#123524]/12 rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-[#123524]">
                Event Waitlist Alerts ({waitlistSubs.length})
              </h2>
              <p className="text-xs text-[#123524]/65">
                You will be notified here when matching upcoming events are published.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {waitlistSubs.map((sub) => (
              <div
                key={sub._id}
                className="flex items-center justify-between gap-2 rounded-2xl bg-[#F8F5EE] border border-[#123524]/10 px-4 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[#123524] truncate">{sub.city}</p>
                  <p className="text-[11px] text-[#123524]/65 truncate">
                    {sub.categories?.length > 0
                      ? sub.categories.join(', ')
                      : 'All activity categories'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={removingSubId === sub._id}
                  onClick={() => handleUnsubscribeWaitlist(sub._id)}
                  className="px-3 py-1 rounded-full bg-white border border-[#123524]/15 text-[#991B1B] hover:bg-[#FEE2E2] text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  {removingSubId === sub._id ? 'Removing...' : 'Unsubscribe'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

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
        <div className="space-y-3">
          {notifications.map((notif) => {
            const iconBox = getNotificationIconBox(notif.type);
            return (
              <article
                key={notif._id}
                className={`bg-white rounded-3xl p-5 flex items-start gap-4 transition-colors border ${
                  notif.isRead ? 'border-[#123524]/10' : 'border-[#123524] shadow-sm'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${iconBox.bg}`}
                >
                  {iconBox.icon}
                </div>

                <div className="flex-1 min-w-0">
                  <div
                    role={notif.link ? 'button' : undefined}
                    tabIndex={notif.link ? 0 : undefined}
                    onClick={() => {
                      if (notif.link) handleNotificationClick(notif);
                    }}
                    onKeyDown={(e) => {
                      if (notif.link && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        handleNotificationClick(notif);
                      }
                    }}
                    className={notif.link ? 'cursor-pointer group' : ''}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display text-sm sm:text-base font-bold text-[#123524] flex items-center gap-2 min-w-0 group-hover:underline">
                        <span className="truncate">{notif.title}</span>
                        {!notif.isRead && (
                          <span
                            className="w-2 h-2 rounded-full bg-[#B5F261] ring-2 ring-[#123524] shrink-0 inline-block"
                            aria-label="Unread"
                          />
                        )}
                      </p>
                      <span className="text-xs text-[#123524]/55 shrink-0 tabular-nums">
                        {formatDateTime(notif.createdAt)}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-[#123524]/80 mt-1 leading-relaxed">
                      {notif.message}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      {notif.link && (
                        <button
                          type="button"
                          onClick={() => handleNotificationClick(notif)}
                          className="text-xs font-bold text-[#123524] underline underline-offset-4 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>Open details</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                      {!notif.isRead && (
                        <button
                          type="button"
                          onClick={() => handleMarkAsRead(notif._id)}
                          className="text-xs font-semibold text-[#123524]/70 hover:text-[#123524] cursor-pointer"
                        >
                          Mark as read
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(notif._id)}
                      disabled={actionLoading === notif._id}
                      className="p-2 rounded-full text-[#123524]/45 hover:text-[#991B1B] hover:bg-[#FEE2E2]/60 transition-colors cursor-pointer"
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
