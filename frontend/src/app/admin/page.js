'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Users,
  Award,
  CalendarDays,
  Clock,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
  Ticket,
  FileCheck2,
  History,
} from 'lucide-react';
import adminService from '../../services/admin.service.js';
import LoadingState from '../../components/common/LoadingState.js';
import ErrorState from '../../components/common/ErrorState.js';
import StatusBadge from '../../components/admin/StatusBadge.js';
import { formatDateTime, formatPrice } from '../../utils/formatters.js';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [pendingApplicationsCount, setPendingApplicationsCount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, appsRes] = await Promise.allSettled([
        adminService.getStats(),
        adminService.getOrganizerApplications({ status: 'pending', limit: 1 }),
      ]);

      if (statsRes.status !== 'fulfilled') {
        throw statsRes.reason || new Error('Failed to load admin dashboard statistics.');
      }

      setStats(statsRes.value?.data?.stats || null);

      if (appsRes.status === 'fulfilled') {
        const totalPending = appsRes.value?.data?.pagination?.total;
        setPendingApplicationsCount(typeof totalPending === 'number' ? totalPending : 0);
      } else {
        setPendingApplicationsCount(null);
      }
    } catch (err) {
      setError(err.message || 'Failed to load admin dashboard statistics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (loading) {
    return <LoadingState message="Loading platform metrics..." />;
  }

  if (error) {
    return <ErrorState title="Unable to load dashboard" message={error} onRetry={fetchStats} />;
  }

  const platformKpis = [
    {
      label: 'Total Users',
      value: stats?.users?.total ?? 0,
      sub: `${stats?.users?.active ?? 0} active · ${stats?.users?.suspended ?? 0} suspended`,
      icon: Users,
      href: '/admin/users',
      cardClass: 'bg-[#123524] text-[#F8F5EE]',
      valueClass: 'text-[#B5F261]',
      subClass: 'text-[#F8F5EE]/70',
      borderClass: 'border-white/15',
    },
    {
      label: 'Organizers',
      value: stats?.users?.organizers ?? 0,
      sub: `${stats?.users?.members ?? 0} standard members`,
      icon: Award,
      href: '/admin/organizers',
      cardClass: 'bg-white text-[#123524] border border-[#123524]/12',
      valueClass: 'text-[#123524]',
      subClass: 'text-[#123524]/65',
      borderClass: 'border-[#123524]/10',
    },
    {
      label: 'Total Events',
      value: stats?.events?.total ?? 0,
      sub: `${stats?.events?.published ?? 0} published · ${stats?.events?.upcoming ?? 0} upcoming`,
      icon: CalendarDays,
      href: '/admin/events',
      cardClass: 'bg-[#C6E9D1] text-[#123524]',
      valueClass: 'text-[#123524]',
      subClass: 'text-[#123524]/75',
      borderClass: 'border-[#123524]/10',
    },
    {
      label: 'Confirmed Bookings',
      value: stats?.bookings?.confirmed ?? 0,
      sub: `${stats?.bookings?.total ?? 0} total reservations`,
      icon: Ticket,
      href: '/admin/bookings',
      cardClass: 'bg-[#F6C5CC] text-[#123524]',
      valueClass: 'text-[#123524]',
      subClass: 'text-[#123524]/75',
      borderClass: 'border-[#123524]/10',
    },
  ];

  const moderationQueues = [
    {
      label: 'Organizer Applications',
      count: pendingApplicationsCount ?? '—',
      description: 'Members waiting for host verification & approval',
      badge: 'Review Queue',
      href: '/admin/applications',
      icon: FileCheck2,
      ctaClass: 'bg-[#123524] text-[#F8F5EE]',
    },
    {
      label: 'Pending Event Moderation',
      count: stats?.events?.pendingApprovals ?? 0,
      description: `${stats?.events?.draft ?? 0} drafts · ${stats?.events?.rejected ?? 0} rejected`,
      badge: 'Events',
      href: '/admin/events?status=pending',
      icon: Clock,
      ctaClass: 'bg-[#B5F261] text-[#123524]',
    },
    {
      label: 'Open Safety Reports',
      count: stats?.reports?.open ?? 0,
      description: `${stats?.reports?.total ?? 0} total submitted safety reports`,
      badge: 'Safety',
      href: '/admin/reports',
      icon: ShieldAlert,
      ctaClass: 'border border-[#123524]/20 text-[#123524]',
    },
  ];

  const recentLogs = stats?.recentModerationLogs || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#123524]">
            Admin Overview
          </h1>
          <p className="text-sm text-[#123524]/70 mt-1">
            Real-time platform health, moderation queues, and administrative audit activity.
          </p>
        </div>
        <Link
          href="/admin/logs"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#123524]/15 text-xs font-bold text-[#123524] hover:border-[#123524] transition-colors self-start sm:self-auto"
        >
          <History className="w-3.5 h-3.5" />
          <span>Full Audit Log</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {platformKpis.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className={`rounded-3xl p-5 flex flex-col justify-between transition-transform hover:-translate-y-0.5 ${item.cardClass}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className={`text-xs font-semibold ${item.subClass}`}>{item.label}</p>
                  <p
                    className={`font-display text-3xl font-extrabold mt-2 tabular-nums ${item.valueClass}`}
                  >
                    {item.value}
                  </p>
                </div>
                <Icon className="w-5 h-5 shrink-0 opacity-75" />
              </div>
              <div
                className={`mt-4 pt-3 border-t flex items-center justify-between gap-2 text-xs ${item.borderClass} ${item.subClass}`}
              >
                <span className="truncate">{item.sub}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Platform Booking & Revenue Summary */}
      <div className="bg-white rounded-3xl border border-[#123524]/12 p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
            Booking Lifecycle
          </p>
          <p className="font-display text-xl font-extrabold text-[#123524] tabular-nums">
            {stats?.bookings?.confirmed ?? 0} Confirmed
          </p>
          <p className="text-xs text-[#123524]/70 tabular-nums">
            {stats?.bookings?.pending ?? 0} pending payment · {stats?.bookings?.cancelled ?? 0}{' '}
            cancelled
          </p>
        </div>

        <div className="space-y-1 md:border-l md:border-[#123524]/10 md:pl-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
            Gross Payment Volume
          </p>
          <p className="font-display text-xl font-extrabold text-[#123524] tabular-nums">
            {stats?.revenue?.gross ? formatPrice(stats.revenue.gross) : '₹0'}
          </p>
          <p className="text-xs text-[#123524]/70 tabular-nums">
            Refunded: {stats?.revenue?.refunded ? formatPrice(stats.revenue.refunded) : '₹0'}
          </p>
        </div>

        <div className="space-y-1 md:border-l md:border-[#123524]/10 md:pl-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
            Net Platform Volume
          </p>
          <p className="font-display text-xl font-extrabold text-[#123524] tabular-nums">
            {stats?.revenue?.net ? formatPrice(stats.revenue.net) : '₹0'}
          </p>
          <p className="text-xs text-[#123524]/70">Derived from verified booking payments</p>
        </div>
      </div>

      {/* Moderation Queues */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-[#123524]">Moderation Queues</h2>
          <span className="text-xs font-medium text-[#123524]/60">Prioritized action items</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {moderationQueues.map((queue) => {
            const Icon = queue.icon;
            return (
              <div
                key={queue.label}
                className="bg-white rounded-3xl border border-[#123524]/12 p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#123524]/60">
                      <Icon className="w-4 h-4 text-[#123524]" />
                      {queue.badge}
                    </span>
                    <span className="font-display text-2xl font-extrabold text-[#123524] tabular-nums">
                      {queue.count}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#123524]">{queue.label}</h3>
                  <p className="text-xs sm:text-sm text-[#123524]/70">{queue.description}</p>
                </div>

                <Link
                  href={queue.href}
                  className={`inline-flex items-center justify-center px-5 py-2.5 rounded-full text-xs font-bold transition-opacity hover:opacity-90 w-fit ${queue.ctaClass}`}
                >
                  Open Queue
                </Link>
              </div>
            );
          })}
        </div>
      </div>

      {/* Platform Summary & Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white rounded-3xl border border-[#123524]/12 p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#123524]">
              Platform Activity Summary
            </h2>
            <CheckCircle2 className="w-5 h-5 text-[#123524]" />
          </div>

          <div className="divide-y divide-[#123524]/10 text-sm">
            <div className="py-3 flex items-center justify-between gap-3">
              <span className="text-[#123524]/70">Active / Suspended Accounts</span>
              <span className="font-bold text-[#123524] tabular-nums">
                {stats?.users?.active ?? 0} active / {stats?.users?.suspended ?? 0} suspended
              </span>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <span className="text-[#123524]/70">Upcoming Events</span>
              <Link
                href="/admin/events?status=published"
                className="font-bold text-[#123524] underline underline-offset-4 tabular-nums"
              >
                {stats?.events?.upcoming ?? 0} upcoming ({stats?.events?.cancelled ?? 0} cancelled)
              </Link>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <span className="text-[#123524]/70">Total Bookings (Confirmed)</span>
              <Link
                href="/admin/bookings"
                className="font-bold text-[#123524] underline underline-offset-4 tabular-nums"
              >
                {stats?.bookings?.total ?? 0} ({stats?.bookings?.confirmed ?? 0} confirmed)
              </Link>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <span className="text-[#123524]/70">Admin Accounts</span>
              <span className="font-bold text-[#123524] tabular-nums">
                {stats?.users?.admins ?? 0}
              </span>
            </div>
          </div>
        </section>

        <section className="lg:col-span-7 bg-white rounded-3xl border border-[#123524]/12 p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#123524]">
              Recent Moderation Actions
            </h2>
            <Link
              href="/admin/logs"
              className="text-xs font-bold text-[#123524] underline underline-offset-4"
            >
              View audit trail
            </Link>
          </div>

          {recentLogs.length === 0 ? (
            <p className="text-sm text-[#123524]/60 py-8 text-center">
              No moderation actions recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-[#123524]/10">
              {recentLogs.map((log) => (
                <div
                  key={log._id}
                  className="py-3.5 flex items-start justify-between gap-3 text-xs sm:text-sm"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[#123524] capitalize">
                        {log.actionType?.replace(/_/g, ' ')}
                      </span>
                      <StatusBadge value={log.targetType} />
                    </div>
                    <p className="text-xs text-[#123524]/70 truncate">
                      {log.reason || 'Recorded moderation action'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-[#123524]">
                      {log.admin?.fullName || 'Admin'}
                    </p>
                    <p className="text-[11px] text-[#123524]/55 tabular-nums">
                      {formatDateTime(log.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
