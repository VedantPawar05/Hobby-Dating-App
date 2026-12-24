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
import AvatarPhoto from '../../../../../components/common/AvatarPhoto.js';
import LoadingState from '../../../../../components/common/LoadingState.js';
import EmptyState from '../../../../../components/common/EmptyState.js';
import MixerCountdown from '../../../../../components/mixer/MixerCountdown.js';
import AttendeeCard from '../../../../../components/mixer/AttendeeCard.js';
import ReportModal from '../../../../../components/common/ReportModal.js';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog.js';
import PublicProfileModal from '../../../../../components/profile/PublicProfileModal.js';
import FeedbackPromptCard from '../../../../../components/events/FeedbackPromptCard.js';
import IcebreakerCard from '../../../../../components/events/IcebreakerCard.js';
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
      <div className="max-w-3xl mx-auto py-6 space-y-5">
        <BackButton fallbackHref={`/events/${eventId}`} label="Back to Event" />

        <div
          role="alert"
          className="bg-white border border-[#BA1A1A]/30 rounded-[32px] p-10 text-center flex flex-col items-center gap-4"
        >
          <div className="w-14 h-14 rounded-3xl bg-[#FEE2E2] text-[#991B1B] flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#123524]">QR Check-In Required</h1>
          <p className="text-sm text-[#123524]/75 max-w-md">{error}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
            <Link
              href="/dashboard"
              className="px-6 py-2.5 rounded-full border border-[#123524]/20 text-[#123524] hover:bg-[#F8F5EE] text-xs font-semibold"
            >
              Back to My Hub
            </Link>
            <button
              type="button"
              onClick={loadMixer}
              className="px-6 py-2.5 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const userFirstName = user?.fullName?.trim().split(/\s+/)[0] || 'You';

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      <div className="flex items-center justify-between gap-4">
        <BackButton fallbackHref={`/events/${eventId}`} label="Back to Event" />
        <Link
          href="/matches"
          className="text-xs font-bold text-[#123524] underline underline-offset-4"
        >
          View Matches →
        </Link>
      </div>

      {/* Hero Split Banner */}
      <section className="rounded-[32px] overflow-hidden grid grid-cols-1 md:grid-cols-12 border border-[#123524]/12">
        <div className="md:col-span-4 h-44 md:h-auto bg-[#123524]/10 relative overflow-hidden">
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
            <div className="w-full h-full bg-gradient-to-br from-[#1C4D35] to-[#0D261A] p-5 flex items-end text-white">
              <span className="text-xs font-bold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
                {eventInfo?.category || 'Activity Mixer'}
              </span>
            </div>
          )}
        </div>

        <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-5 bg-[#123524] text-[#F8F5EE]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/10 text-[#B5F261] text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>24-Hour Post-Event Mixer</span>
            </span>

            {mixerInfo?.isActive ? (
              <span className="px-3 py-1 rounded-full bg-[#B5F261] text-[#123524] text-xs font-extrabold">
                Window Open
              </span>
            ) : mixerInfo?.state === 'expired' ? (
              <span className="px-3 py-1 rounded-full bg-[#FEE2E2] text-[#991B1B] text-xs font-bold">
                Window Closed
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-[#FDE69A] text-[#123524] text-xs font-bold">
                Opens After Event
              </span>
            )}
          </div>

          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
              {eventInfo?.title || 'Post-Event Mixer'}
            </h1>
            <p className="text-sm text-[#F8F5EE]/80 mt-1.5 leading-relaxed">
              Privately tag attendees you clicked with. One-way tags stay secret—only mutual tags
              unlock a match.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/15">
            {mixerInfo?.isActive ? (
              <MixerCountdown expiresAt={mixerInfo.expiresAt} onExpire={handleWindowExpired} />
            ) : (
              <span className="text-xs text-[#F8F5EE]/80">
                {mixerInfo?.state === 'expired'
                  ? `Closed ${formatDateTime(mixerInfo.expiresAt)}`
                  : mixerInfo?.startsAt
                  ? `Opens ${formatDateTime(mixerInfo.startsAt)}`
                  : '24-hour window'}
              </span>
            )}
            <span className="text-xs text-[#F8F5EE]/75 font-medium">
              QR-verified attendees only
            </span>
          </div>
        </div>
      </section>

      {feedback.message && (
        <div
          role="status"
          className={`p-4 rounded-2xl text-sm font-semibold flex items-center gap-2.5 ${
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

      {mixerInfo?.state === 'not_started' && (
        <section className="bg-white border border-[#123524]/12 rounded-[32px] p-10 text-center flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-3xl bg-[#C6E9D1] text-[#123524] flex items-center justify-center">
            <Clock className="w-7 h-7" aria-hidden="true" />
          </div>
          <h2 className="font-display text-2xl font-bold text-[#123524]">
            Mixer Opens After the Event Ends
          </h2>
          <p className="text-sm text-[#123524]/75 max-w-md">
            This 24-hour mixer unlocks automatically at{' '}
            <span className="font-bold text-[#123524]">{formatDateTime(mixerInfo.startsAt)}</span>.
          </p>
        </section>
      )}

      {mixerInfo?.state === 'expired' && (
        <section className="bg-white border border-[#123524]/12 rounded-[32px] p-10 text-center flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-3xl bg-[#FDE69A] text-[#123524] flex items-center justify-center">
            <Clock className="w-7 h-7" aria-hidden="true" />
          </div>
          <h2 className="font-display text-2xl font-bold text-[#123524]">
            This 24-Hour Mixer Has Expired
          </h2>
          <p className="text-sm text-[#123524]/75 max-w-md">
            The 24-hour post-event tagging window closed on{' '}
            <span className="font-bold text-[#123524]">{formatDateTime(mixerInfo.expiresAt)}</span>
            . Any mutual matches you made are waiting in Matches.
          </p>
          <Link
            href="/matches"
            className="mt-2 px-6 py-3 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-xs font-bold"
          >
            View Matches
          </Link>
        </section>
      )}

      {mixerInfo?.isActive && (
        <section className="space-y-4">
          <div className="flex items-start sm:items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#C6E9D1]/65 text-[#123524] text-xs font-semibold">
            <Lock className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span>
              Only QR-checked-in attendees appear here. One-way tags remain private unless both
              people tap Privately Tag.
            </span>
          </div>

          <IcebreakerCard category={eventInfo?.category} title="Mixer Icebreaker" />

          {attendees.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No Eligible Attendees Yet"
              description="No other discoverable checked-in attendees are available in this mixer right now."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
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

      {eventMatches.length > 0 && (
        <section className="bg-white border border-[#123524]/12 rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-[#123524]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-[#123524]">
                Mutual Matches from This Event ({eventMatches.length})
              </h2>
            </div>
            <Link
              href="/matches"
              className="text-xs font-bold text-[#123524] underline underline-offset-4"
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
                  className="p-4 rounded-2xl bg-[#F8F5EE] border border-[#123524]/10 flex flex-col justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() =>
                      person?._id &&
                      setProfileTarget({ userId: person._id, initialUser: person })
                    }
                    className="flex items-center gap-3 text-left group cursor-pointer"
                  >
                    <AvatarPhoto
                      src={person?.profilePicture}
                      name={person?.fullName || 'Matched Member'}
                      sizeClass="w-10 h-10 text-xs"
                      fallbackBgClass="bg-[#F6C5CC] text-[#123524]"
                    />
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#123524] group-hover:underline truncate">
                        {person?.fullName || 'Matched Member'}
                      </p>
                      {person?.city && (
                        <p className="text-xs text-[#123524]/65 flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{person.city}</span>
                        </p>
                      )}
                    </div>
                  </button>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#123524]/10">
                    <span className="text-[11px] text-[#123524]/65 font-medium">
                      Matched {formatDateTime(match.matchedAt)}
                    </span>
                    {isMatchBlocked ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEE2E2] text-[#991B1B] text-[11px] font-bold">
                        <ShieldBan className="w-3 h-3" aria-hidden="true" />
                        <span>Blocked</span>
                      </span>
                    ) : (
                      <Link
                        href={`/chat?matchId=${match._id}`}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-xs font-bold"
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

      {/* Mutual Match Celebration Modal */}
      {revealedMatch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D261A]/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="match-title"
        >
          <div className="w-full max-w-md bg-[#123524] text-[#F8F5EE] rounded-[32px] p-8 text-center space-y-6 border border-[#B5F261]/30 relative shadow-2xl">
            <button
              type="button"
              onClick={() => setRevealedMatch(null)}
              aria-label="Close modal"
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/10 text-[#F8F5EE] flex items-center justify-center hover:bg-white/20 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>

            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#B5F261] text-[#123524] text-xs font-extrabold">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>It&apos;s a Mutual Match!</span>
            </span>

            <div className="flex items-center justify-center -space-x-3">
              <AvatarPhoto
                src={user?.profilePicture}
                name={user?.fullName || 'You'}
                sizeClass="w-16 h-16 text-lg"
                fallbackBgClass="bg-[#B5F261] text-[#123524]"
                className="ring-4 ring-[#123524]"
              />
              <AvatarPhoto
                src={revealedMatch.matchedUser?.profilePicture}
                name={revealedMatch.matchedUser?.fullName || 'Match'}
                sizeClass="w-16 h-16 text-lg"
                fallbackBgClass="bg-[#F6C5CC] text-[#123524]"
                className="ring-4 ring-[#123524]"
              />
            </div>

            <div className="space-y-2">
              <h2 id="match-title" className="font-display text-3xl font-extrabold">
                {userFirstName} &amp; {revealedMatch.matchedUser?.fullName}
              </h2>
              <p className="text-sm text-[#F8F5EE]/80">
                Both of you privately tagged each other after{' '}
                <span className="font-bold text-white">
                  {revealedMatch.event?.title || eventInfo?.title}
                </span>
                . Your 1:1 private chat is now unlocked.
              </p>
            </div>

            <div className="space-y-2.5">
              <Link
                href={`/chat?matchId=${revealedMatch._id}`}
                className="w-full py-3.5 px-6 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageSquare className="w-4 h-4" aria-hidden="true" />
                <span>Start Chatting</span>
              </Link>
              <Link
                href="/matches"
                className="block w-full py-3 px-6 rounded-full border border-white/25 text-[#F8F5EE] hover:bg-white/10 font-semibold text-xs text-center transition-colors"
              >
                View All Matches
              </Link>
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
