'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Clock,
  Lock,
  Sparkles,
  Users,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  ShieldBan,
  HeartHandshake,
  MessageSquare,
  MapPin,
  X,
} from 'lucide-react';
import ProtectedRoute from '../../../../../components/auth/ProtectedRoute.js';
import { useAuth } from '../../../../../context/AuthContext.js';
import mixerService from '../../../../../services/mixer.service.js';
import { userService } from '../../../../../services/user.service.js';
import BackButton from '../../../../../components/common/BackButton.js';
import LoadingState from '../../../../../components/common/LoadingState.js';
import ErrorState from '../../../../../components/common/ErrorState.js';
import EmptyState from '../../../../../components/common/EmptyState.js';
import MixerCountdown from '../../../../../components/mixer/MixerCountdown.js';
import AttendeeCard from '../../../../../components/mixer/AttendeeCard.js';
import ReportModal from '../../../../../components/common/ReportModal.js';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog.js';
import PublicProfileModal from '../../../../../components/profile/PublicProfileModal.js';
import FeedbackPromptCard from '../../../../../components/events/FeedbackPromptCard.js';
import { getCategoryFallbackImage } from '../../../../../constants/media.js';
import { formatDateTime } from '../../../../../utils/formatters.js';

function MixerContent() {
  const { eventId } = useParams();
  const { user } = useAuth();

  const [eventInfo, setEventInfo] = useState(null);
  const [mixerInfo, setMixerInfo] = useState(null);
  const [attendees, setAttendees] = useState([]);
  const [eventMatches, setEventMatches] = useState([]);
  const [revealedMatch, setRevealedMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [taggingId, setTaggingId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [reportTarget, setReportTarget] = useState(null);
  const [profileTarget, setProfileTarget] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blockLoading, setBlockLoading] = useState(false);
  const [blockedIds, setBlockedIds] = useState([]);
  const [useFallback, setUseFallback] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);

  const loadMixer = useCallback(async () => {
    setLoading(true);
    setError('');
    setUseFallback(false);
    setFallbackFailed(false);
    try {
      const [availRes, matchesRes, blockedRes] = await Promise.all([
        mixerService.getMixerAvailability(eventId),
        mixerService.getMyMatches({ eventId, limit: 24 }).catch(() => null),
        userService.getBlockedUsers({ limit: 100 }).catch(() => null),
      ]);
      const availData = availRes?.data;
      setEventInfo(availData?.event || null);
      setMixerInfo(availData?.mixer || null);
      setEventMatches(matchesRes?.data?.matches || []);
      const loadedBlockedIds = Array.isArray(blockedRes?.data?.blockedUsers)
        ? blockedRes.data.blockedUsers.map((u) => u._id)
        : [];
      setBlockedIds(loadedBlockedIds);

      if (availData?.mixer?.isActive) {
        const listRes = await mixerService.getMixerAttendees(eventId, { page: 1, limit: 24 });
        const rawAttendees = listRes?.data?.attendees || [];
        setAttendees(rawAttendees.filter((a) => !loadedBlockedIds.includes(a._id)));
        if (listRes?.data?.mixer) {
          setMixerInfo(listRes.data.mixer);
        }
      } else {
        setAttendees([]);
      }
    } catch (err) {
      setError(err.message || 'Unable to access the post-event mixer for this event.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadMixer();
  }, [loadMixer]);

  const handleWindowExpired = useCallback(() => {
    setMixerInfo((prev) =>
      prev ? { ...prev, state: 'expired', isActive: false, remainingMs: 0 } : prev
    );
  }, []);

  const handleTagAttendee = async (toUserId) => {
    setTaggingId(toUserId);
    setFeedback({ type: '', message: '' });

    try {
      const res = await mixerService.tagAttendee(eventId, toUserId);
      const createdTag = res?.data?.tag;
      const isMatched = Boolean(res?.data?.matched && res?.data?.match);
      const newMatch = res?.data?.match || null;

      setAttendees((prev) =>
        prev.map((item) =>
          item._id === toUserId
            ? {
                ...item,
                taggedByMe: true,
                taggedAt: createdTag?.createdAt || new Date().toISOString(),
              }
            : item
        )
      );

      if (isMatched && newMatch) {
        setEventMatches((prev) => {
          const exists = prev.some((m) => m._id === newMatch._id);
          return exists ? prev : [newMatch, ...prev];
        });
        setRevealedMatch(newMatch);
        setFeedback({
          type: 'success',
          message: `Mutual match unlocked with ${newMatch.matchedUser?.fullName || 'this attendee'}!`,
        });
      } else {
        setFeedback({
          type: 'success',
          message: 'Private tag saved. Only you can see the tags you cast.',
        });
      }
    } catch (err) {
      if (err.status === 410 || err.code === 'MIXER_EXPIRED') {
        handleWindowExpired();
      }
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to save private tag.',
      });
    } finally {
      setTaggingId(null);
    }
  };

  const handleConfirmBlock = async (reason = '') => {
    if (!blockTarget?._id || blockLoading) return;
    setBlockLoading(true);
    setFeedback({ type: '', message: '' });
    try {
      await userService.blockUser(
        blockTarget._id,
        String(reason || '').trim().slice(0, 200) || 'Blocked from post-event mixer'
      );
      setBlockedIds((prev) => (prev.includes(blockTarget._id) ? prev : [...prev, blockTarget._id]));
      setAttendees((prev) => prev.filter((a) => a._id !== blockTarget._id));
      setFeedback({
        type: 'success',
        message: `${blockTarget.fullName || 'Member'} has been blocked and removed from your mixer list.`,
      });
      setBlockTarget(null);
    } catch (err) {
      setBlockTarget(null);
      setFeedback({
        type: 'error',
        message: err?.message || 'Could not block attendee.',
      });
    } finally {
      setBlockLoading(false);
    }
  };

  if (loading) {
    return <LoadingState message="Verifying attendance & mixer window..." />;
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto py-6 flex flex-col gap-5">
        <BackButton fallbackHref={`/events/${eventId}`} label="Back to Event" />

        <div
          role="alert"
          className="bg-light-surface-container border border-light-error rounded-lg p-8 sm:p-12 text-center flex flex-col items-center gap-3 shadow-sm"
        >
          <div className="w-12 h-12 rounded-full bg-light-error-container text-light-error flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-title text-title-lg text-charcoal-text">QR Check-In Required</h1>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">{error}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
            <Link
              href="/dashboard"
              className="px-5 py-2.5 rounded-md border border-light-outline text-charcoal-text hover:bg-sage-secondary font-label text-label-lg"
            >
              Back to My Hub
            </Link>
            <button
              type="button"
              onClick={loadMixer}
              className="px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const userFirstName = user?.fullName?.trim().split(/\s+/)[0] || 'You';
  const userInitials = user?.fullName
    ? user.fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p.charAt(0).toUpperCase())
        .join('')
    : 'ME';

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-5 sm:gap-gutter-lg pb-12">
      <div className="flex items-center justify-between gap-4">
        <BackButton fallbackHref={`/events/${eventId}`} label="Back to Event" />
        <Link
          href="/matches"
          className="font-label text-label-md text-light-primary hover:underline"
        >
          View Matches →
        </Link>
      </div>

      {/* Event & 24-Hour Countdown Split Banner matching PostEventMixerDesktop & Mobile */}
      <section className="bg-light-surface-container border border-light-outline-variant rounded-xl overflow-hidden shadow-sm grid grid-cols-1 md:grid-cols-12">
        <div className="md:col-span-4 h-36 md:h-auto bg-sage-secondary relative overflow-hidden">
          {!fallbackFailed ? (
            <img
              src={
                eventInfo?.coverImage && !useFallback
                  ? eventInfo.coverImage
                  : getCategoryFallbackImage(eventInfo?.category)
              }
              alt={eventInfo?.title || 'Event cover'}
              onError={() => {
                if (eventInfo?.coverImage && !useFallback) {
                  setUseFallback(true);
                } else {
                  setFallbackFailed(true);
                }
              }}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-emerald-primary via-deep-emerald to-primary-10 p-4 flex items-end text-white">
              <span className="font-label text-label-sm uppercase tracking-wider bg-white/15 px-2.5 py-1 rounded-full">
                {eventInfo?.category || 'Activity Mixer'}
              </span>
            </div>
          )}
        </div>

        <div className="md:col-span-8 p-4 sm:p-6 flex flex-col justify-between gap-4 bg-deep-emerald text-light-on-primary">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-20 border border-primary-40 text-primary-90 font-label text-label-sm">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>24-Hour Post-Event Mixer</span>
            </span>

            {mixerInfo?.isActive ? (
              <span className="px-3 py-1 rounded-full bg-tertiary-95 text-tertiary-20 font-label text-label-sm">
                Window Open
              </span>
            ) : mixerInfo?.state === 'expired' ? (
              <span className="px-3 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm">
                Window Closed
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-primary-20 text-primary-95 font-label text-label-sm">
                Opens After Event
              </span>
            )}
          </div>

          <div>
            <h1 className="font-headline text-headline-sm sm:text-headline-md text-light-on-primary">
              {eventInfo?.title || 'Post-Event Mixer'}
            </h1>
            <p className="font-body text-body-sm sm:text-body-md text-primary-95 mt-1">
              Privately tag attendees you clicked with. One-way tags stay secret—only mutual tags
              unlock a match.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-primary-40">
            {mixerInfo?.isActive ? (
              <MixerCountdown expiresAt={mixerInfo.expiresAt} onExpire={handleWindowExpired} />
            ) : (
              <span className="text-body-sm text-primary-95">
                {mixerInfo?.state === 'expired'
                  ? `Closed ${formatDateTime(mixerInfo.expiresAt)}`
                  : mixerInfo?.startsAt
                  ? `Opens ${formatDateTime(mixerInfo.startsAt)}`
                  : '24-hour window'}
              </span>
            )}
            <span className="text-body-sm text-primary-95">QR-verified attendees only</span>
          </div>
        </div>
      </section>

      {/* Feedback Banner */}
      {feedback.message && (
        <div
          role="status"
          className={`p-3.5 rounded-lg text-body-md flex items-center gap-2.5 border ${
            feedback.type === 'success'
              ? 'bg-primary-95 border-emerald-primary/40 text-deep-emerald'
              : 'bg-light-error-container border-light-error/40 text-light-on-error-container'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-deep-emerald" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-light-error" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Not Started State */}
      {mixerInfo?.state === 'not_started' && (
        <section className="bg-light-surface-container border border-light-outline-variant rounded-lg p-8 sm:p-12 text-center flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-sage-secondary text-deep-emerald flex items-center justify-center">
            <Clock className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="font-title text-title-lg text-charcoal-text">
            Mixer Opens After the Event Ends
          </h2>
          <p className="text-body-md text-light-on-surface-variant max-w-md">
            This 24-hour mixer unlocks automatically at{' '}
            <span className="font-semibold text-charcoal-text">
              {formatDateTime(mixerInfo.startsAt)}
            </span>
            .
          </p>
        </section>
      )}

      {/* Expired State */}
      {mixerInfo?.state === 'expired' && (
        <section className="bg-light-surface-container border border-light-outline-variant rounded-lg p-8 sm:p-12 text-center flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-tertiary-95 text-tertiary-20 flex items-center justify-center">
            <Clock className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="font-title text-title-lg text-charcoal-text">
            This 24-Hour Mixer Has Expired
          </h2>
          <p className="text-body-md text-light-on-surface-variant max-w-md">
            The 24-hour post-event tagging window closed on{' '}
            <span className="font-semibold text-charcoal-text">
              {formatDateTime(mixerInfo.expiresAt)}
            </span>
            . Any mutual matches you made are waiting in Matches.
          </p>
          <Link
            href="/matches"
            className="mt-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg"
          >
            View Matches
          </Link>
        </section>
      )}

      {/* Active Attendee Grid */}
      {mixerInfo?.isActive && (
        <section className="flex flex-col gap-4">
          <div className="flex items-start sm:items-center gap-2.5 px-4 py-3 rounded-md bg-sage-secondary border border-light-outline-variant text-deep-emerald">
            <Lock className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span className="text-body-sm">
              Only QR-checked-in attendees appear here. One-way tags are never disclosed.
            </span>
          </div>

          {attendees.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No Eligible Attendees Yet"
              description="No other discoverable checked-in attendees are available in this mixer right now."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-gutter-lg items-stretch">
              {attendees.map((attendee) => (
                <AttendeeCard
                  key={attendee._id}
                  attendee={attendee}
                  tagging={taggingId === attendee._id}
                  disabled={Boolean(taggingId) || !mixerInfo?.isActive}
                  onTag={handleTagAttendee}
                  onReport={(target) => setReportTarget(target)}
                  onBlock={(target) => setBlockTarget(target)}
                  onViewProfile={(target) =>
                    target?._id &&
                    setProfileTarget({ userId: target._id, initialUser: target })
                  }
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Mutual Matches Unlocked From This Event */}
      {eventMatches.length > 0 && (
        <section className="bg-light-surface-container border border-emerald-primary rounded-xl p-5 shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-coral-match" aria-hidden="true" />
              <h2 className="font-title text-title-lg text-charcoal-text">
                Mutual Matches from This Event ({eventMatches.length})
              </h2>
            </div>
            <Link
              href="/matches"
              className="font-label text-label-md text-light-primary hover:underline"
            >
              View All Mutual Matches
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {eventMatches.map((match) => {
              const person = match.matchedUser;
              const isMatchBlocked = Boolean(person?._id && blockedIds.includes(person._id));
              return (
                <div
                  key={match._id}
                  className="p-4 rounded-lg bg-sage-secondary/60 border border-light-outline-variant flex flex-col justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() =>
                      person?._id &&
                      setProfileTarget({ userId: person._id, initialUser: person })
                    }
                    className="flex items-center gap-3 text-left group"
                  >
                    {person?.profilePicture ? (
                      <img
                        src={person.profilePicture}
                        alt={person.fullName}
                        className="w-10 h-10 rounded-full object-cover border border-emerald-primary shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-coral-95 text-coral-20 font-bold flex items-center justify-center text-xs shrink-0">
                        {person?.fullName?.charAt(0) || 'M'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-charcoal-text group-hover:text-light-primary transition-colors truncate">
                        {person?.fullName || 'Matched Member'}
                      </p>
                      {person?.city && (
                        <p className="text-body-sm text-light-on-surface-variant flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{person.city}</span>
                        </p>
                      )}
                    </div>
                  </button>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
                    <span className="text-[11px] text-deep-emerald font-medium">
                      Matched {formatDateTime(match.matchedAt)}
                    </span>
                    {isMatchBlocked ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm">
                        <ShieldBan className="w-3 h-3" aria-hidden="true" />
                        <span>Blocked</span>
                      </span>
                    ) : (
                      <Link
                        href={`/chat?matchId=${match._id}`}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-sm"
                      >
                        <MessageSquare className="w-3 h-3" aria-hidden="true" />
                        <span>Chat</span>
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <FeedbackPromptCard
        eventId={eventId}
        eventTitle={eventInfo?.title}
        hasEnded={Boolean(mixerInfo?.startsAt && new Date(mixerInfo.startsAt) <= new Date())}
        isAuthenticated
      />

      {/* Mutual Match Reveal Modal matching MutualMatchRevealDesktop & Mobile */}
      {revealedMatch && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-gutter-md sm:p-gutter-lg bg-charcoal-text/45"
          role="dialog"
          aria-modal="true"
          aria-labelledby="match-title"
        >
          <div className="w-full max-w-sm sm:max-w-md bg-light-surface-container border border-light-outline-variant rounded-xl shadow-xl overflow-hidden">
            <div className="bg-deep-emerald text-light-on-primary p-5 sm:p-6 text-center relative">
              <button
                type="button"
                onClick={() => setRevealedMatch(null)}
                aria-label="Close modal"
                className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 w-8 h-8 rounded-full bg-primary-20 text-light-on-primary flex items-center justify-center hover:bg-primary-30"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-coral-95 text-coral-20 font-label text-label-sm mb-2.5 sm:mb-3">
                <HeartHandshake className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mutual Connection</span>
              </span>
              <h2
                id="match-title"
                className="font-headline text-headline-md sm:text-headline-lg text-light-on-primary"
              >
                It&apos;s a Mutual Match!
              </h2>
            </div>

            <div className="p-5 sm:p-6 flex flex-col items-center text-center gap-4 sm:gap-5">
              {/* Both Profile Avatars */}
              <div className="flex items-center justify-center -space-x-3">
                {user?.profilePicture ? (
                  <img
                    src={user.profilePicture}
                    alt={user.fullName}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-4 border-light-surface-container"
                  />
                ) : (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-sage-secondary border-4 border-light-surface-container text-deep-emerald flex items-center justify-center font-headline text-title-lg sm:text-headline-sm font-extrabold">
                    {userInitials}
                  </div>
                )}

                {revealedMatch.matchedUser?.profilePicture ? (
                  <img
                    src={revealedMatch.matchedUser.profilePicture}
                    alt={revealedMatch.matchedUser.fullName}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-4 border-light-surface-container"
                  />
                ) : (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-coral-95 border-4 border-light-surface-container text-coral-20 flex items-center justify-center font-headline text-title-lg sm:text-headline-sm font-extrabold">
                    {revealedMatch.matchedUser?.fullName
                      ?.trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p.charAt(0).toUpperCase())
                      .join('') || 'M'}
                  </div>
                )}
              </div>

              <div>
                <h3 className="font-title text-title-lg text-charcoal-text">
                  {userFirstName} &amp; {revealedMatch.matchedUser?.fullName}
                </h3>
                <p className="text-body-sm sm:text-body-md text-light-on-surface-variant mt-1">
                  You and {revealedMatch.matchedUser?.fullName} both privately tagged each other
                  after{' '}
                  <span className="font-semibold text-charcoal-text">
                    {revealedMatch.event?.title || eventInfo?.title}
                  </span>
                  .
                </p>
              </div>

              <div className="w-full flex flex-col gap-2.5">
                <Link
                  href={`/chat?matchId=${revealedMatch._id}`}
                  className="w-full py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageSquare className="w-4 h-4" aria-hidden="true" />
                  <span>Start Chatting</span>
                </Link>
                <Link
                  href="/matches"
                  className="w-full py-3 rounded-md bg-sage-secondary text-deep-emerald border border-light-outline-variant hover:bg-secondary-90 font-label text-label-lg text-center transition-colors"
                >
                  View Matches
                </Link>
              </div>
            </div>
          </div>
        </div>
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
          if (blocked) {
            setAttendees((prev) => prev.filter((a) => a._id !== targetId));
          }
        }}
        onReportUser={(target) => setReportTarget(target)}
      />

      <ConfirmDialog
        isOpen={Boolean(blockTarget)}
        title={`Block ${blockTarget?.fullName || 'this attendee'}?`}
        description="Blocking this member removes them from your mixer discovery and prevents messaging or future mutual matches."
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

      <ReportModal
        isOpen={Boolean(reportTarget)}
        targetType="user"
        targetId={reportTarget?._id}
        targetLabel={reportTarget?.fullName}
        onClose={() => setReportTarget(null)}
      />
    </div>
  );
}

export default function EventMixerPage() {
  return (
    <ProtectedRoute>
      <MixerContent />
    </ProtectedRoute>
  );
}
