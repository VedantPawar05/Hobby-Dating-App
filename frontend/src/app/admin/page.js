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
import Card, { CardHeader, CardBody } from '../../components/common/Card.js';
import LoadingState from '../../components/common/LoadingState.js';
import ErrorState from '../../components/common/ErrorState.js';
import StatusBadge from '../../components/admin/StatusBadge.js';
import { formatDateTime } from '../../utils/formatters.js';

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
      sub: `${stats?.users?.active ?? 0} active • ${stats?.users?.suspended ?? 0} suspended`,
      icon: Users,
      href: '/admin/users',
      accent: 'bg-primary-95 text-emerald-primary',
    },
    {
      label: 'Organizers',
      value: stats?.users?.organizers ?? 0,
      sub: `${stats?.users?.members ?? 0} standard members`,
      icon: Award,
      href: '/admin/organizers',
      accent: 'bg-primary-95 text-deep-emerald',
    },
    {
      label: 'Total Events',
      value: stats?.events?.total ?? 0,
      sub: `${stats?.events?.published ?? 0} published • ${stats?.events?.upcoming ?? 0} upcoming`,
      icon: CalendarDays,
      href: '/admin/events',
      accent: 'bg-sage-secondary/20 text-deep-emerald',
    },
    {
      label: 'Confirmed Bookings',
      value: stats?.bookings?.confirmed ?? 0,
      sub: `${stats?.bookings?.total ?? 0} total reservations`,
      icon: Ticket,
      href: '/admin/bookings',
      accent: 'bg-coral-95 text-coral-20',
    },
  ];

  const moderationQueues = [
    {
      label: 'Organizer Applications',
      count: pendingApplicationsCount ?? '—',
      description: 'Members waiting for organizer approval',
      badge: 'Review Queue',
      href: '/admin/applications',
      icon: FileCheck2,
      accent: 'bg-primary-95 text-emerald-primary',
    },
    {
      label: 'Pending Event Moderation',
      count: stats?.events?.pendingApprovals ?? 0,
      description: `${stats?.events?.draft ?? 0} drafts • ${stats?.events?.rejected ?? 0} rejected`,
      badge: 'Events',
      href: '/admin/events?status=pending',
      icon: Clock,
      accent: 'bg-tertiary-95 text-tertiary-20',
    },
    {
      label: 'Open Safety Reports',
      count: stats?.reports?.open ?? 0,
      description: `${stats?.reports?.total ?? 0} total submitted safety reports`,
      badge: 'Safety',
      href: '/admin/reports',
      icon: ShieldAlert,
      accent: 'bg-coral-95 text-coral-20',
    },
  ];

  const recentLogs = stats?.recentModerationLogs || [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-primary-20">
            Platform Overview
          </h1>
          <p className="text-sm text-primary-30 mt-1">
            Real-time platform health, moderation queues, and administrative audit activity.
          </p>
        </div>
        <Link
          href="/admin/logs"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-primary hover:text-deep-emerald transition-colors"
        >
          <History className="w-3.5 h-3.5" />
          <span>Full Audit Log</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Platform KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {platformKpis.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.label} href={item.href} className="block group">
              <Card
                hover
                className="p-4 sm:p-5 h-full flex flex-col justify-between bg-light-surface-container border-light-outline-variant"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-primary-40 truncate">
                      {item.label}
                    </p>
                    <p className="font-display text-2xl sm:text-3xl font-extrabold text-primary-20 mt-1">
                      {item.value}
                    </p>
                  </div>
                  <div className={`p-2 sm:p-2.5 rounded-xl shrink-0 ${item.accent}`}>
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-light-outline-variant/60 flex items-center justify-between gap-2 text-[11px] sm:text-xs text-primary-30">
                  <span className="truncate">{item.sub}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 text-primary-40 group-hover:text-emerald-primary transition-colors" />
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Moderation Queues */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-primary-20">Moderation Queues</h2>
          <span className="text-xs font-medium text-primary-40">Prioritized action items</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {moderationQueues.map((queue) => {
            const Icon = queue.icon;
            return (
              <Link key={queue.label} href={queue.href} className="block group">
                <Card
                  hover
                  className="p-5 h-full flex flex-col justify-between bg-light-surface-container border-light-outline-variant"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-light-surface text-primary-30 border border-light-outline-variant">
                        {queue.badge}
                      </span>
                      <h3 className="text-sm font-bold text-primary-20 pt-1">{queue.label}</h3>
                    </div>
                    <div className={`p-2.5 rounded-xl shrink-0 ${queue.accent}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-2">
                    <div>
                      <p className="font-display text-2xl font-extrabold text-primary-20">
                        {queue.count}
                      </p>
                      <p className="text-xs text-primary-40 mt-0.5">{queue.description}</p>
                    </div>
                    <span className="inline-flex items-center text-xs font-semibold text-emerald-primary group-hover:translate-x-0.5 transition-transform">
                      Open
                      <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Platform Summary & Recent Moderation Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-light-surface-container border-light-outline-variant">
          <CardHeader className="border-light-outline-variant/60">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-primary-20">
                Platform Activity Summary
              </h2>
              <CheckCircle2 className="w-4 h-4 text-emerald-primary" />
            </div>
          </CardHeader>
          <CardBody className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-light-outline-variant/60">
              <span className="text-primary-30">Active / Suspended Accounts</span>
              <span className="font-semibold text-primary-20">
                {stats?.users?.active ?? 0} active / {stats?.users?.suspended ?? 0} suspended
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-light-outline-variant/60">
              <span className="text-primary-30">Upcoming Events</span>
              <Link
                href="/admin/events?status=published"
                className="font-semibold text-emerald-primary hover:underline"
              >
                {stats?.events?.upcoming ?? 0} upcoming ({stats?.events?.cancelled ?? 0} cancelled)
              </Link>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-light-outline-variant/60">
              <span className="text-primary-30">Total Bookings (Confirmed)</span>
              <Link
                href="/admin/bookings"
                className="font-semibold text-emerald-primary hover:underline"
              >
                {stats?.bookings?.total ?? 0} ({stats?.bookings?.confirmed ?? 0} confirmed)
              </Link>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-primary-30">Admin Accounts</span>
              <span className="font-semibold text-primary-20">{stats?.users?.admins ?? 0}</span>
            </div>
          </CardBody>
        </Card>

        <Card className="bg-light-surface-container border-light-outline-variant">
          <CardHeader className="border-light-outline-variant/60">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-primary-20">
                Recent Moderation Actions
              </h2>
              <Link
                href="/admin/logs"
                className="text-xs font-semibold text-emerald-primary hover:underline"
              >
                View audit trail
              </Link>
            </div>
          </CardHeader>
          <CardBody>
            {recentLogs.length === 0 ? (
              <p className="text-sm text-primary-40 py-6 text-center">
                No moderation actions recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-light-outline-variant/60">
                {recentLogs.map((log) => (
                  <div
                    key={log._id}
                    className="py-3 flex items-start justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-primary-20 capitalize">
                          {log.actionType?.replace(/_/g, ' ')}
                        </span>
                        <StatusBadge value={log.targetType} />
                      </div>
                      <p className="text-xs text-primary-30 truncate">
                        {log.reason || 'Recorded moderation action'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-medium text-primary-20">
                        {log.admin?.fullName || 'Admin'}
                      </p>
                      <p className="text-[11px] text-primary-40">
                        {formatDateTime(log.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
