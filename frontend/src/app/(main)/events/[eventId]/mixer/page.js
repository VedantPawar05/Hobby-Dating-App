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
  UserPlus,
  Image as ImageIcon,
  Send,
  Trash2,
  Flag,
} from 'lucide-react';
import ProtectedRoute from '../../../../../components/auth/ProtectedRoute.js';
import { useAuth } from '../../../../../context/AuthContext.js';
import mixerService from '../../../../../services/mixer.service.js';
import { getSocket } from '../../../../../services/socket.service.js';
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
  const [communityTab, setCommunityTab] = useState('attendees');

  // Connection Requests state
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [outgoingRequests, setOutgoingRequests] = useState([]);
  const [connBusyId, setConnBusyId] = useState(null);

  // Group Discussion state
  const [discussionMessages, setDiscussionMessages] = useState([]);
  const [discussionInput, setDiscussionInput] = useState('');
  const [discussionBusy, setDiscussionBusy] = useState(false);

  // Event Photos state
  const [eventPhotos, setEventPhotos] = useState([]);
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);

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
        const [listRes, connRes, discRes, photoRes] = await Promise.all([
          mixerService.getMixerAttendees(eventId, { page: 1, limit: 24 }),
          mixerService.getConnectionRequests(eventId).catch(() => null),
          mixerService.getDiscussionMessages(eventId, { page: 1, limit: 30 }).catch(() => null),
          mixerService.getEventPhotos(eventId, { page: 1, limit: 24 }).catch(() => null),
        ]);
        const rawAttendees = listRes?.data?.attendees || [];
        setAttendees(rawAttendees.filter((a) => !loadedBlockedIds.includes(a._id)));
        if (listRes?.data?.mixer) {
          setMixerInfo(listRes.data.mixer);
        }
        setIncomingRequests(connRes?.data?.incoming || []);
        setOutgoingRequests(connRes?.data?.outgoing || []);
        setDiscussionMessages(discRes?.data?.messages || []);
        setEventPhotos(photoRes?.data?.photos || []);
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

  useEffect(() => {
    if (!mixerInfo?.isActive || !eventId) return undefined;
    const socket = getSocket();
    if (!socket) return undefined;

    socket.emit('JOIN_EVENT_DISCUSSION', { eventId });

    const onNewMessage = (msg) => {
      if (!msg || String(msg.event) !== String(eventId)) return;
      setDiscussionMessages((prev) =>
        prev.some((m) => String(m._id) === String(msg._id)) ? prev : [...prev, msg]
      );
    };

    const onDeletedMessage = (payload) => {
      if (!payload || String(payload.eventId) !== String(eventId)) return;
      setDiscussionMessages((prev) =>
        prev.map((m) =>
          String(m._id) === String(payload.messageId)
            ? { ...m, isDeleted: true, content: '[Message deleted]' }
            : m
        )
      );
    };

    socket.on('EVENT_DISCUSSION_MESSAGE', onNewMessage);
    socket.on('EVENT_DISCUSSION_DELETED', onDeletedMessage);

    return () => {
      socket.emit('LEAVE_EVENT_DISCUSSION', { eventId });
      socket.off('EVENT_DISCUSSION_MESSAGE', onNewMessage);
      socket.off('EVENT_DISCUSSION_DELETED', onDeletedMessage);
    };
  }, [mixerInfo?.isActive, eventId]);

  const handleSendConnectionRequest = async (toUserId) => {
    if (!toUserId || connBusyId) return;
    setConnBusyId(toUserId);
    setFeedback({ type: '', message: '' });
    try {
      const res = await mixerService.sendConnectionRequest(eventId, toUserId);
      if (res?.data?.request) {
        setOutgoingRequests((prev) => [
          res.data.request,
          ...prev.filter((r) => String(r._id) !== String(res.data.request._id)),
        ]);
      }
      setFeedback({ type: 'success', message: 'Connection request sent!' });
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to send connection request.' });
    } finally {
      setConnBusyId(null);
    }
  };

  const handleRespondConnectionRequest = async (requestId, action) => {
    if (!requestId || connBusyId) return;
    setConnBusyId(requestId);
    setFeedback({ type: '', message: '' });
    try {
      const res = await mixerService.respondToConnectionRequest(requestId, action);
      const updated = res?.data?.request;
      setIncomingRequests((prev) =>
        prev.map((r) => (String(r._id) === String(requestId) ? { ...r, status: updated?.status || action } : r))
      );
      setOutgoingRequests((prev) =>
        prev.map((r) => (String(r._id) === String(requestId) ? { ...r, status: updated?.status || action } : r))
      );
      if (action === 'accept' && res?.data?.match) {
        const matchesRes = await mixerService.getMyMatches({ eventId, limit: 24 }).catch(() => null);
        if (matchesRes?.data?.matches) {
          setEventMatches(matchesRes.data.matches);
        }
        setFeedback({ type: 'success', message: 'Connection accepted! 1:1 chat is now unlocked.' });
      } else {
        setFeedback({ type: 'success', message: `Connection request ${action}ed.` });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to update connection request.' });
    } finally {
      setConnBusyId(null);
    }
  };

  const handlePostDiscussion = async (e) => {
    e.preventDefault();
    const content = discussionInput.trim();
    if (!content || discussionBusy) return;
    setDiscussionBusy(true);
    setFeedback({ type: '', message: '' });
    try {
      const res = await mixerService.postDiscussionMessage(eventId, content);
      setDiscussionInput('');
      if (res?.data?.message) {
        setDiscussionMessages((prev) =>
          prev.some((m) => String(m._id) === String(res.data.message._id))
            ? prev
            : [...prev, res.data.message]
        );
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to post message.' });
    } finally {
      setDiscussionBusy(false);
    }
  };

  const handleDeleteDiscussion = async (messageId) => {
    try {
      await mixerService.deleteDiscussionMessage(eventId, messageId);
      setDiscussionMessages((prev) =>
        prev.map((m) =>
          String(m._id) === String(messageId)
            ? { ...m, isDeleted: true, content: '[Message deleted]' }
            : m
        )
      );
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to delete message.' });
    }
  };

  const handleUploadPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFeedback({ type: 'error', message: 'Only JPEG, PNG, and WebP images are allowed.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ type: 'error', message: 'Photo must be 5 MB or smaller.' });
      return;
    }
    setPhotoBusy(true);
    setFeedback({ type: '', message: '' });
    try {
      const fd = new FormData();
      fd.append('image', file);
      if (photoCaption.trim()) fd.append('caption', photoCaption.trim());
      const res = await mixerService.uploadEventPhoto(eventId, fd);
      setPhotoCaption('');
      if (res?.data?.photo) {
        setEventPhotos((prev) => [res.data.photo, ...prev]);
      }
      setFeedback({ type: 'success', message: 'Event photo shared with verified attendees!' });
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to upload event photo.' });
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleDeletePhoto = async (photoId) => {
    try {
      await mixerService.deleteEventPhoto(eventId, photoId);
      setEventPhotos((prev) => prev.filter((p) => String(p._id) !== String(photoId)));
      setFeedback({ type: 'success', message: 'Photo removed.' });
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to remove photo.' });
    }
  };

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
        <section className="space-y-5">
          {/* Community Sub-Navigation */}
          <div className="flex flex-wrap items-center gap-2 bg-white p-1.5 rounded-full border border-[#123524]/12 w-fit">
            {[
              { id: 'attendees', label: 'Attendees & Connections', count: attendees.length },
              { id: 'discussion', label: 'Group Discussion', count: discussionMessages.length },
              { id: 'photos', label: 'Event Photos', count: eventPhotos.length },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCommunityTab(tab.id)}
                className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  communityTab === tab.id
                    ? 'bg-[#123524] text-[#F8F5EE]'
                    : 'text-[#123524]/75 hover:text-[#123524] hover:bg-[#F8F5EE]'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          {communityTab === 'attendees' && (
            <div className="space-y-5">
              <div className="flex items-start sm:items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#C6E9D1]/65 text-[#123524] text-xs font-semibold">
                <Lock className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <span>
                  Only QR-checked-in attendees appear here. One-way tags remain private unless
                  both people tap Privately Tag, and connection requests require explicit acceptance.
                </span>
              </div>

              <IcebreakerCard category={eventInfo?.category} title="Mixer Icebreaker" />

              {/* Explicit Connection Requests Panel */}
              {(incomingRequests.some((r) => r.status === 'pending') ||
                outgoingRequests.some((r) => r.status === 'pending')) && (
                <div className="bg-white border border-[#123524]/12 rounded-3xl p-5 space-y-4">
                  <h2 className="font-display text-base font-bold text-[#123524] flex items-center gap-2">
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                    <span>Connection Requests</span>
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {incomingRequests
                      .filter((r) => r.status === 'pending')
                      .map((reqDoc) => (
                        <div
                          key={reqDoc._id}
                          className="p-3.5 rounded-2xl bg-[#F8F5EE] border border-[#123524]/10 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-[#123524] truncate">
                              {reqDoc.fromUser?.fullName || 'Attendee'}
                            </p>
                            <p className="text-xs text-[#123524]/65">Wants to connect with you</p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={connBusyId === reqDoc._id}
                              onClick={() => handleRespondConnectionRequest(reqDoc._id, 'accept')}
                              className="px-3 py-1.5 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold hover:bg-[#C6F67F] cursor-pointer"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              disabled={connBusyId === reqDoc._id}
                              onClick={() => handleRespondConnectionRequest(reqDoc._id, 'reject')}
                              className="px-3 py-1.5 rounded-full bg-white border border-[#123524]/15 text-[#123524] text-xs font-semibold cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}

                    {outgoingRequests
                      .filter((r) => r.status === 'pending')
                      .map((reqDoc) => (
                        <div
                          key={reqDoc._id}
                          className="p-3.5 rounded-2xl bg-[#F8F5EE] border border-[#123524]/10 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-[#123524] truncate">
                              {reqDoc.toUser?.fullName || 'Attendee'}
                            </p>
                            <p className="text-xs text-[#123524]/65">Request pending</p>
                          </div>
                          <button
                            type="button"
                            disabled={connBusyId === reqDoc._id}
                            onClick={() => handleRespondConnectionRequest(reqDoc._id, 'cancel')}
                            className="px-3 py-1.5 rounded-full bg-white border border-[#123524]/15 text-[#991B1B] text-xs font-semibold cursor-pointer shrink-0"
                          >
                            Cancel
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {attendees.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No Eligible Attendees Yet"
                  description="No other discoverable checked-in attendees are available in this mixer right now."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                  {attendees.map((attendee) => {
                    const hasPendingOutgoing = outgoingRequests.some(
                      (r) =>
                        String(r.toUser?._id || r.toUser) === String(attendee._id) &&
                        r.status === 'pending'
                    );
                    const isAlreadyMatched = eventMatches.some(
                      (m) => String(m.matchedUser?._id) === String(attendee._id)
                    );
                    return (
                      <div key={attendee._id} className="flex flex-col gap-2">
                        <AttendeeCard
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
                        {!isAlreadyMatched && !hasPendingOutgoing && (
                          <button
                            type="button"
                            disabled={connBusyId === attendee._id}
                            onClick={() => handleSendConnectionRequest(attendee._id)}
                            className="w-full py-2 px-4 rounded-full bg-white border border-[#123524]/15 hover:border-[#123524] text-xs font-semibold text-[#123524] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {connBusyId === attendee._id
                                ? 'Sending...'
                                : 'Send Connection Request'}
                            </span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {communityTab === 'discussion' && (
            <div className="bg-white border border-[#123524]/12 rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#123524]/10">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#123524]">
                    Event Group Discussion
                  </h2>
                  <p className="text-xs text-[#123524]/65">
                    Share highlights or follow-up notes with verified attendees.
                  </p>
                </div>
              </div>

              <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                {discussionMessages.length === 0 ? (
                  <p className="text-sm text-[#123524]/60 py-6 text-center">
                    No discussion messages yet. Start the conversation below!
                  </p>
                ) : (
                  discussionMessages.map((msg) => {
                    const isMine = String(msg.sender?._id || msg.sender) === String(user?._id);
                    return (
                      <div
                        key={msg._id}
                        className="p-3.5 rounded-2xl bg-[#F8F5EE] border border-[#123524]/10 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-xs font-bold text-[#123524]">
                              {msg.sender?.fullName || 'Attendee'}
                            </span>
                            <span className="text-[11px] text-[#123524]/55 tabular-nums">
                              {formatDateTime(msg.createdAt)}
                            </span>
                          </div>
                          <p
                            className={`text-sm ${
                              msg.isDeleted ? 'italic text-[#123524]/50' : 'text-[#123524]/85'
                            }`}
                          >
                            {msg.isDeleted ? '[Message deleted]' : msg.content}
                          </p>
                        </div>
                        {!msg.isDeleted && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isMine ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteDiscussion(msg._id)}
                                aria-label="Delete message"
                                className="p-1.5 rounded-full text-[#991B1B]/75 hover:bg-[#FEE2E2] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setReportTarget({
                                    targetType: 'message',
                                    targetId: msg._id,
                                    targetLabel: msg.sender?.fullName || 'Discussion Message',
                                  })
                                }
                                aria-label="Report message"
                                className="p-1.5 rounded-full text-[#123524]/60 hover:bg-white cursor-pointer"
                              >
                                <Flag className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handlePostDiscussion} className="flex items-center gap-2 pt-2">
                <input
                  type="text"
                  value={discussionInput}
                  onChange={(e) => setDiscussionInput(e.target.value)}
                  maxLength={1000}
                  placeholder="Write a message to attendees..."
                  className="flex-1 rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
                />
                <button
                  type="submit"
                  disabled={discussionBusy || !discussionInput.trim()}
                  className="px-5 py-2.5 rounded-full bg-[#123524] text-[#F8F5EE] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#1C4D35] disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{discussionBusy ? 'Posting...' : 'Post'}</span>
                </button>
              </form>
            </div>
          )}

          {communityTab === 'photos' && (
            <div className="bg-white border border-[#123524]/12 rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#123524]/10">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#123524]">
                    Event Photo Sharing
                  </h2>
                  <p className="text-xs text-[#123524]/65">
                    Share JPEG, PNG, or WebP photos (max 5 MB) from this meetup. Only share photos
                    with attendee consent.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={photoCaption}
                    onChange={(e) => setPhotoCaption(e.target.value)}
                    maxLength={240}
                    placeholder="Optional caption..."
                    className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-3.5 py-2 text-xs text-[#123524]"
                  />
                  <label className="px-4 py-2 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#C6F67F] cursor-pointer">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{photoBusy ? 'Uploading...' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={photoBusy}
                      onChange={handleUploadPhoto}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {eventPhotos.length === 0 ? (
                <p className="text-sm text-[#123524]/60 py-8 text-center">
                  No event photos shared yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {eventPhotos.map((photo) => {
                    const isMine =
                      String(photo.uploadedBy?._id || photo.uploadedBy) === String(user?._id);
                    return (
                      <article
                        key={photo._id}
                        className="rounded-2xl border border-[#123524]/12 overflow-hidden bg-[#F8F5EE] flex flex-col"
                      >
                        <img
                          src={photo.imageUrl}
                          alt={photo.caption || 'Shared meetup photo'}
                          className="w-full h-48 object-cover"
                        />
                        <div className="p-3.5 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-display text-xs font-bold text-[#123524] truncate">
                              {photo.uploadedBy?.fullName || 'Attendee'}
                            </p>
                            {photo.caption && (
                              <p className="text-xs text-[#123524]/75 mt-0.5 line-clamp-2">
                                {photo.caption}
                              </p>
                            )}
                          </div>
                          {isMine ? (
                            <button
                              type="button"
                              onClick={() => handleDeletePhoto(photo._id)}
                              aria-label="Remove photo"
                              className="p-1.5 rounded-full text-[#991B1B]/75 hover:bg-[#FEE2E2] cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setReportTarget({
                                  targetType: 'photo',
                                  targetId: photo._id,
                                  targetLabel: photo.uploadedBy?.fullName || 'Event Photo',
                                })
                              }
                              aria-label="Report photo"
                              className="p-1.5 rounded-full text-[#123524]/60 hover:bg-white cursor-pointer shrink-0"
                            >
                              <Flag className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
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
