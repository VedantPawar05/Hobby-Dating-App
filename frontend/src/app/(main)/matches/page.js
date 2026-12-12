'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  HeartHandshake,
  MessageSquare,
  Flag,
  ShieldBan,
  UserCheck,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import ProtectedRoute from '../../../components/auth/ProtectedRoute.js';
import mixerService from '../../../services/mixer.service.js';
import { userService } from '../../../services/user.service.js';
import BackButton from '../../../components/common/BackButton.js';
import LoadingState from '../../../components/common/LoadingState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import EmptyState from '../../../components/common/EmptyState.js';
import PaginationBar from '../../../components/admin/PaginationBar.js';
import ReportModal from '../../../components/common/ReportModal.js';
import ConfirmDialog from '../../../components/common/ConfirmDialog.js';
import PublicProfileModal from '../../../components/profile/PublicProfileModal.js';
import { formatDateTime } from '../../../utils/formatters.js';

function MatchesContent() {
  const [matches, setMatches] = useState([]);
  const [blockedIds, setBlockedIds] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: null, message: '' });
  const [profileTarget, setProfileTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blockLoading, setBlockLoading] = useState(false);

  const fetchMatches = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [res, blockedRes] = await Promise.all([
        mixerService.getMyMatches({ page, limit: 12 }),
        userService.getBlockedUsers({ limit: 100 }).catch(() => null),
      ]);
      setMatches(res?.data?.matches || []);
      if (res?.data?.pagination) {
        setPagination(res.data.pagination);
      }
      if (Array.isArray(blockedRes?.data?.blockedUsers)) {
        setBlockedIds(blockedRes.data.blockedUsers.map((u) => u._id));
      }
    } catch (err) {
      setError(err.message || 'Unable to load your mutual matches.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    fetchMatches();
  }, [fetchMatches]);

  const handleConfirmBlock = async (reason = '') => {
    if (!blockTarget?._id || blockLoading) return;
    setBlockLoading(true);
    setFeedback({ type: null, message: '' });
    try {
      await userService.blockUser(
        blockTarget._id,
        String(reason || '').trim().slice(0, 200) || 'Blocked from mutual matches'
      );
      setBlockedIds((prev) => (prev.includes(blockTarget._id) ? prev : [...prev, blockTarget._id]));
      setFeedback({
        type: 'success',
        message: `${blockTarget.fullName || 'Member'} has been blocked. Chat and mixer interactions are disabled.`,
      });
      setBlockTarget(null);
    } catch (err) {
      setBlockTarget(null);
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to block member.',
      });
    } finally {
      setBlockLoading(false);
    }
  };

  const handleUnblock = async (person) => {
    if (!person?._id || blockLoading) return;
    setBlockLoading(true);
    setFeedback({ type: null, message: '' });
    try {
      await userService.unblockUser(person._id);
      setBlockedIds((prev) => prev.filter((id) => id !== person._id));
      setFeedback({
        type: 'success',
        message: `${person.fullName || 'Member'} has been unblocked.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to unblock member.',
      });
    } finally {
      setBlockLoading(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading your mutual matches..." />;
  }

  if (error) {
    return <ErrorState title="Could not load matches" message={error} onRetry={fetchMatches} />;
  }

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-5 sm:gap-gutter-lg pb-12">
      <div className="flex items-center justify-between">
        <BackButton fallbackHref="/dashboard" label="My Hub" />
        <Link
          href="/chat"
          className="sm:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm"
        >
          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Messages</span>
        </Link>
      </div>

      {/* Header matching MatchesDesktop & MatchesMobile */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-md sm:text-headline-lg text-charcoal-text">
            Your Mutual Matches
          </h1>
          <p className="font-body text-body-sm sm:text-body-md text-light-on-surface-variant mt-1">
            Connections created from shared QR-verified activities.
          </p>
        </div>

        <Link
          href="/events"
          className="hidden sm:inline-block px-4 py-2 rounded-md bg-sage-secondary text-deep-emerald border border-light-outline-variant hover:bg-secondary-90 font-label text-label-md transition-colors"
        >
          Explore Activities
        </Link>
      </div>

      {feedback.message && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`p-3.5 rounded-lg text-body-sm flex items-center gap-2.5 border ${
            feedback.type === 'success'
              ? 'bg-primary-95 border-emerald-primary/40 text-deep-emerald'
              : 'bg-light-error-container border-light-error/40 text-light-on-error-container'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {matches.length === 0 ? (
        <EmptyState
          icon={HeartHandshake}
          title="No mutual matches yet"
          description="Attend an activity, check in with your QR pass, and privately tag people in the 24-hour mixer."
          action={
            <Link
              href="/events"
              className="px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors"
            >
              Explore Activities
            </Link>
          }
        />
      ) : (
        <>
          <section className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-gutter-lg">
            {matches.map((match) => {
              const person = match.matchedUser;
              const isBlocked = Boolean(person?._id && blockedIds.includes(person._id));
              const initials = person?.fullName
                ? person.fullName
                    .split(' ')
                    .map((n) => n.charAt(0))
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()
                : 'VM';

              return (
                <article
                  key={match._id}
                  className="bg-light-surface-container border border-light-outline-variant rounded-lg p-4 sm:p-5 flex flex-col justify-between gap-3 sm:gap-4 shadow-sm"
                >
                  <div className="flex flex-col gap-3 sm:gap-4">
                    <header className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          person?._id &&
                          setProfileTarget({ userId: person._id, initialUser: person })
                        }
                        className="flex items-center gap-3 min-w-0 text-left group"
                      >
                        {person?.profilePicture ? (
                          <img
                            src={person.profilePicture}
                            alt={person.fullName}
                            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover border border-emerald-primary shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-coral-95 text-coral-20 border border-coral-match flex items-center justify-center font-headline text-title-md sm:text-title-lg font-bold shrink-0">
                            {initials}
                          </div>
                        )}

                        <div className="min-w-0">
                          <h2 className="font-title text-title-md sm:text-title-lg text-charcoal-text group-hover:text-light-primary transition-colors truncate">
                            {person?.fullName || 'VibeMeet Member'}
                          </h2>
                          <p className="text-body-sm text-light-on-surface-variant truncate">
                            {person?.city ? `${person.city} · ` : ''}Matched{' '}
                            {formatDateTime(match.matchedAt)}
                          </p>
                        </div>
                      </button>

                      {isBlocked ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm shrink-0">
                          <ShieldBan className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Blocked</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-coral-95 text-coral-20 font-label text-label-sm shrink-0">
                          <HeartHandshake className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                          <span className="sm:hidden">Match</span>
                          <span className="hidden sm:inline">Mutual Match</span>
                        </span>
                      )}
                    </header>

                    <p className="text-body-sm sm:text-body-md text-charcoal-text">
                      Shared event:{' '}
                      {match.event?._id ? (
                        <Link
                          href={`/events/${match.event._id}`}
                          className="text-light-primary font-semibold hover:underline"
                        >
                          {match.event.title}
                        </Link>
                      ) : (
                        <span className="font-semibold">{match.event?.title || 'Event'}</span>
                      )}
                    </p>

                    {person?.bio && (
                      <p className="text-body-sm text-light-on-surface-variant line-clamp-2">
                        {person.bio}
                      </p>
                    )}

                    {person?.interests?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {person.interests.slice(0, 5).map((interest) => (
                          <span
                            key={interest}
                            className="px-2.5 py-0.5 rounded-full bg-sage-secondary text-deep-emerald text-label-sm capitalize"
                          >
                            {interest}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Footer CTA */}
                  <footer className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
                    <div className="flex items-center gap-2">
                      {person?._id && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setProfileTarget({ userId: person._id, initialUser: person })
                            }
                            className="px-2.5 py-1.5 rounded text-label-sm text-charcoal-text hover:bg-sage-secondary transition-colors"
                          >
                            View Profile
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setReportTarget({ _id: person._id, fullName: person.fullName })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-label-sm text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container transition-colors"
                          >
                            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Report</span>
                          </button>
                          {!isBlocked && (
                            <button
                              type="button"
                              onClick={() => setBlockTarget(person)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-label-sm text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container transition-colors"
                            >
                              <ShieldBan className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Block</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    {isBlocked ? (
                      <button
                        type="button"
                        disabled={blockLoading}
                        onClick={() => handleUnblock(person)}
                        className="px-3.5 py-2 rounded-md border border-light-outline text-charcoal-text hover:bg-sage-secondary font-label text-label-md inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <UserCheck className="w-4 h-4" aria-hidden="true" />
                        <span>Unblock</span>
                      </button>
                    ) : (
                      <Link
                        href={`/chat?matchId=${match._id}`}
                        className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-md inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <MessageSquare className="w-4 h-4" aria-hidden="true" />
                        <span>Chat</span>
                      </Link>
                    )}
                  </footer>
                </article>
              );
            })}
          </section>

          <PaginationBar
            pagination={pagination}
            onPageChange={(nextPage) => setPage(nextPage)}
          />
        </>
      )}

      <PublicProfileModal
        isOpen={Boolean(profileTarget)}
        userId={profileTarget?.userId}
        initialUser={profileTarget?.initialUser}
        isBlocked={Boolean(profileTarget?.userId && blockedIds.includes(profileTarget.userId))}
        onClose={() => setProfileTarget(null)}
        onBlockChange={({ userId: targetId, blocked }) => {
          setBlockedIds((prev) =>
            blocked
              ? prev.includes(targetId)
                ? prev
                : [...prev, targetId]
              : prev.filter((id) => id !== targetId)
          );
        }}
        onReportUser={(target) => setReportTarget(target)}
      />

      <ReportModal
        isOpen={Boolean(reportTarget)}
        targetType="user"
        targetId={reportTarget?._id}
        targetLabel={reportTarget?.fullName}
        onClose={() => setReportTarget(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(blockTarget)}
        title={`Block ${blockTarget?.fullName || 'this member'}?`}
        description="Blocking disables chat and hides you from each other in mixers and profile views."
        confirmLabel="Block Member"
        confirmVariant="danger"
        showReason
        requireReason={false}
        reasonLabel="Reason (Optional)"
        reasonPlaceholder="Optional note (up to 200 characters)..."
        loading={blockLoading}
        onConfirm={handleConfirmBlock}
        onClose={() => setBlockTarget(null)}
      />
    </div>
  );
}

export default function MatchesPage() {
  return (
    <ProtectedRoute>
      <MatchesContent />
    </ProtectedRoute>
  );
}
