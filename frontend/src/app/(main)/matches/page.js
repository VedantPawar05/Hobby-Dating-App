'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import AvatarPhoto from '../../../components/common/AvatarPhoto.js';
import { MatchCardSkeleton } from '../../../components/common/LoadingState.js';
import { useDeferredLoading } from '../../../hooks/useDeferredLoading.js';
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
  const showSkeleton = useDeferredLoading(loading, 150);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: null, message: '' });
  const [profileTarget, setProfileTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blockLoading, setBlockLoading] = useState(false);

  const mountedRef = useRef(true);
  const fetchSeqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchMatches = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    setError('');
    try {
      const [res, blockedRes] = await Promise.all([
        mixerService.getMyMatches({ page, limit: 12 }),
        userService.getBlockedUsers({ limit: 100 }).catch(() => null),
      ]);
      if (!mountedRef.current || seq !== fetchSeqRef.current) return;
      setMatches(res?.data?.matches || []);
      if (res?.data?.pagination) {
        setPagination(res.data.pagination);
      }
      if (Array.isArray(blockedRes?.data?.blockedUsers)) {
        setBlockedIds(blockedRes.data.blockedUsers.map((u) => u._id));
      }
    } catch (err) {
      if (!mountedRef.current || seq !== fetchSeqRef.current) return;
      setError(err.message || 'Unable to load your mutual matches.');
    } finally {
      if (mountedRef.current && seq === fetchSeqRef.current) {
        setLoading(false);
      }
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

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-4">
      <div className="flex items-center justify-between gap-3">
        <BackButton fallbackHref="/dashboard" label="My Hub" />
        <Link
          href="/chat"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold hover:bg-[#C6F67F] transition-colors"
        >
          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Open Chat</span>
        </Link>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#123524]">
            Your Mutual Matches
          </h1>
          <p className="text-sm text-[#123524]/70 mt-1">
            Connections created from shared QR-verified activities.
          </p>
        </div>

        <Link
          href="/events"
          className="hidden sm:inline-block px-5 py-2.5 rounded-full bg-white border border-[#123524]/15 text-[#123524] hover:border-[#123524] text-xs font-semibold transition-colors"
        >
          Explore Activities
        </Link>
      </div>

      {feedback.message && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-[#C6E9D1] text-[#123524]'
              : 'bg-[#FEE2E2] text-[#991B1B]'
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

      {loading && matches.length === 0 ? (
        showSkeleton ? (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <MatchCardSkeleton key={idx} />
            ))}
          </section>
        ) : (
          <div className="min-h-[320px]" aria-hidden="true" />
        )
      ) : error ? (
        <ErrorState title="Could not load matches" message={error} onRetry={fetchMatches} />
      ) : matches.length === 0 ? (
        <EmptyState
          icon={HeartHandshake}
          title="No mutual matches yet"
          description="Attend an activity, check in with your QR pass, and privately tag people in the 24-hour mixer."
          action={
            <Link
              href="/events"
              className="px-6 py-3 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-sm font-bold transition-colors"
            >
              Explore Activities
            </Link>
          }
        />
      ) : (
        <>
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {matches.map((match) => {
              const person = match.matchedUser;
              const isBlocked = Boolean(person?._id && blockedIds.includes(person._id));

              return (
                <article
                  key={match._id}
                  className="bg-white border border-[#123524]/12 rounded-3xl p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-4">
                    <header className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          person?._id &&
                          setProfileTarget({ userId: person._id, initialUser: person })
                        }
                        className="flex items-center gap-3.5 min-w-0 text-left group cursor-pointer"
                      >
                        <AvatarPhoto
                          src={person?.profilePicture}
                          name={person?.fullName || 'VibeMeet Member'}
                          sizeClass="w-12 h-12 sm:w-14 sm:h-14 text-base"
                          shapeClass="rounded-2xl"
                          fallbackBgClass="bg-[#F6C5CC] text-[#123524]"
                        />

                        <div className="min-w-0">
                          <h2 className="font-display text-lg font-bold text-[#123524] group-hover:underline truncate">
                            {person?.fullName || 'VibeMeet Member'}
                          </h2>
                          <p className="text-xs text-[#123524]/65 truncate">
                            {person?.city ? `${person.city} · ` : ''}Matched{' '}
                            {formatDateTime(match.matchedAt)}
                          </p>
                        </div>
                      </button>

                      {isBlocked ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FEE2E2] text-[#991B1B] text-xs font-bold shrink-0">
                          <ShieldBan className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Blocked</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold shrink-0">
                          <HeartHandshake className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Mutual Match</span>
                        </span>
                      )}
                    </header>

                    <p className="text-xs sm:text-sm text-[#123524]/80">
                      Shared event:{' '}
                      {match.event?._id ? (
                        <Link
                          href={`/events/${match.event._id}`}
                          className="font-bold text-[#123524] underline underline-offset-4"
                        >
                          {match.event.title}
                        </Link>
                      ) : (
                        <span className="font-bold">{match.event?.title || 'Event'}</span>
                      )}
                    </p>

                    {person?.bio && (
                      <p className="text-xs sm:text-sm text-[#123524]/70 line-clamp-2">
                        {person.bio}
                      </p>
                    )}

                    {person?.interests?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {person.interests.slice(0, 5).map((interest) => (
                          <span
                            key={interest}
                            className="px-3 py-1 rounded-full bg-[#F8F5EE] text-[#123524] text-xs font-semibold capitalize"
                          >
                            {interest}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <footer className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[#123524]/10">
                    <div className="flex items-center gap-2">
                      {person?._id && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setProfileTarget({ userId: person._id, initialUser: person })
                            }
                            className="px-3 py-1.5 rounded-full text-xs font-semibold text-[#123524] hover:bg-[#F8F5EE] cursor-pointer"
                          >
                            Profile
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setReportTarget({ _id: person._id, fullName: person.fullName })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium text-[#123524]/65 hover:text-[#991B1B] hover:bg-[#FEE2E2]/60 cursor-pointer"
                          >
                            <Flag className="w-3 h-3" aria-hidden="true" />
                            <span>Report</span>
                          </button>
                          {!isBlocked && (
                            <button
                              type="button"
                              onClick={() => setBlockTarget(person)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium text-[#123524]/65 hover:text-[#991B1B] hover:bg-[#FEE2E2]/60 cursor-pointer"
                            >
                              <ShieldBan className="w-3 h-3" aria-hidden="true" />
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
                        className="px-4 py-2 rounded-full border border-[#123524]/20 text-xs font-semibold text-[#123524] hover:bg-[#F8F5EE] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Unblock</span>
                      </button>
                    ) : (
                      <Link
                        href={`/chat?matchId=${match._id}`}
                        className="px-5 py-2 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Chat</span>
                      </Link>
                    )}
                  </footer>
                </article>
              );
            })}
          </section>

          <PaginationBar pagination={pagination} onPageChange={(nextPage) => setPage(nextPage)} />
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
