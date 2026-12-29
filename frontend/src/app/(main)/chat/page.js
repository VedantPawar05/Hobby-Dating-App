'use client';

import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  MessageSquare,
  Send,
  ArrowLeft,
  Check,
  CheckCheck,
  Search,
  ChevronRight,
  Flag,
  ShieldBan,
  UserCheck,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import ProtectedRoute from '../../../components/auth/ProtectedRoute.js';
import { useAuth } from '../../../context/AuthContext.js';
import chatService from '../../../services/chat.service.js';
import { userService } from '../../../services/user.service.js';
import { getSocket } from '../../../services/socket.service.js';
import BackButton from '../../../components/common/BackButton.js';
import AvatarPhoto from '../../../components/common/AvatarPhoto.js';
import LoadingState from '../../../components/common/LoadingState.js';
import EmptyState from '../../../components/common/EmptyState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import ReportModal from '../../../components/common/ReportModal.js';
import ConfirmDialog from '../../../components/common/ConfirmDialog.js';
import PublicProfileModal from '../../../components/profile/PublicProfileModal.js';

function formatMessageTime(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatChatDateSeparator(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) return 'TODAY';
  return date
    .toLocaleDateString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
    .toUpperCase();
}

function ChatContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();

  const matchIdParam = searchParams.get('matchId');
  const conversationIdParam = searchParams.get('conversationId');

  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(conversationIdParam || null);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [otherTyping, setOtherTyping] = useState(false);
  const [socketConnected, setSocketConnected] = useState(true);
  const [mobileView, setMobileView] = useState(conversationIdParam ? 'chat' : 'list');
  const [blockedIds, setBlockedIds] = useState([]);
  const [peerBlockedConvIds, setPeerBlockedConvIds] = useState([]);
  const [safetyFeedback, setSafetyFeedback] = useState({ type: null, message: '' });
  const [profileTarget, setProfileTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blockLoading, setBlockLoading] = useState(false);

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const lastTypingEmittedRef = useRef(0);
  const mountedRef = useRef(true);
  const convFetchSeqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const scrollToBottom = (smooth = true) => {
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
  };

  const loadConversations = useCallback(async () => {
    const seq = ++convFetchSeqRef.current;
    try {
      const [res, blockedRes] = await Promise.all([
        chatService.getConversations({ page: 1, limit: 50 }),
        userService.getBlockedUsers({ limit: 100 }).catch(() => null),
      ]);
      if (!mountedRef.current || seq !== convFetchSeqRef.current) return [];
      const convs = res?.data?.conversations || [];
      setConversations(convs);
      if (Array.isArray(blockedRes?.data?.blockedUsers)) {
        setBlockedIds(blockedRes.data.blockedUsers.map((u) => u._id));
      }
      return convs;
    } catch (err) {
      if (!mountedRef.current || seq !== convFetchSeqRef.current) return [];
      setError(err.message || 'Unable to load conversations.');
      return [];
    } finally {
      if (mountedRef.current && seq === convFetchSeqRef.current) {
        setLoadingConversations(false);
      }
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    setError('');

    async function initialize() {
      const convs = await loadConversations();
      if (!isMounted) return;

      if (matchIdParam) {
        try {
          const res = await chatService.createOrGetConversation(matchIdParam);
          const conv = res?.data?.conversation;
          if (conv && isMounted) {
            setActiveId(conv._id);
            setActiveConversation(conv);
            setMobileView('chat');
            setConversations((prev) => {
              const exists = prev.some((c) => c._id === conv._id);
              return exists ? prev : [conv, ...prev];
            });
          }
        } catch (err) {
          if (isMounted) setError(err.message || 'Could not open conversation for this match.');
        }
      } else if (conversationIdParam) {
        setActiveId(conversationIdParam);
        setMobileView('chat');
      } else if (convs.length > 0 && window.innerWidth >= 768) {
        setActiveId(convs[0]._id);
        setActiveConversation(convs[0]);
      } else if (convs.length === 0) {
        setActiveId(null);
        setActiveConversation(null);
        setMobileView('list');
      }
    }

    initialize();

    return () => {
      isMounted = false;
    };
  }, [matchIdParam, conversationIdParam, loadConversations]);

  useEffect(() => {
    setOtherTyping(false);
    setError('');
    setProfileTarget(null);
    setReportTarget(null);
    setBlockTarget(null);
    if (!activeId) {
      setMessages([]);
      setActiveConversation(null);
      return;
    }

    let isMounted = true;
    setLoadingMessages(true);

    async function fetchConversationData() {
      try {
        const [convRes, msgsRes] = await Promise.all([
          chatService.getConversation(activeId),
          chatService.getMessages(activeId, { page: 1, limit: 100 }),
        ]);

        if (!isMounted) return;

        const conv = convRes?.data?.conversation;
        const msgs = msgsRes?.data?.messages || [];

        setActiveConversation(conv);
        setMessages(msgs);

        if (conv?.unreadCount > 0) {
          chatService.markAsRead(activeId).catch(() => {});
          const socket = getSocket();
          if (socket) {
            socket.emit('mark_read', { conversationId: activeId });
          }
          setConversations((prev) =>
            prev.map((c) => (c._id === activeId ? { ...c, unreadCount: 0 } : c))
          );
        }

        setTimeout(() => scrollToBottom(false), 50);
      } catch (err) {
        if (isMounted) setError(err.message || 'Could not load messages.');
      } finally {
        if (isMounted) setLoadingMessages(false);
      }
    }

    fetchConversationData();

    return () => {
      isMounted = false;
    };
  }, [activeId]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) {
      setSocketConnected(false);
      return undefined;
    }

    setSocketConnected(socket.connected);

    if (activeId) {
      socket.emit('join_conversation', { conversationId: activeId });
    }

    const handleConnect = () => {
      setSocketConnected(true);
      if (activeId) {
        socket.emit('join_conversation', { conversationId: activeId });
      }
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleNewMessage = (newMsg) => {
      const msgConvId =
        typeof newMsg.conversation === 'object'
          ? newMsg.conversation?._id
          : newMsg.conversation;

      if (msgConvId === activeId) {
        setMessages((prev) => {
          const exists = prev.some((m) => m._id === newMsg._id);
          if (exists) return prev;
          return [...prev, newMsg];
        });

        const isRecipient =
          (newMsg.recipient?._id ? newMsg.recipient._id.toString() : newMsg.recipient?.toString()) ===
          user?._id?.toString();

        if (isRecipient) {
          socket.emit('mark_read', { conversationId: activeId });
          chatService.markAsRead(activeId).catch(() => {});
        }

        setTimeout(() => scrollToBottom(true), 50);
      }

      setConversations((prev) =>
        prev.map((conv) => {
          if (conv._id === msgConvId) {
            const isUnread =
              msgConvId !== activeId &&
              (newMsg.recipient?._id
                ? newMsg.recipient._id.toString()
                : newMsg.recipient?.toString()) === user?._id?.toString();

            return {
              ...conv,
              lastMessage: newMsg,
              lastMessageAt: newMsg.createdAt,
              unreadCount: isUnread ? (conv.unreadCount || 0) + 1 : conv.unreadCount,
            };
          }
          return conv;
        })
      );
    };

    const handleMessagesRead = ({ conversationId: readConvId, readerId }) => {
      if (readConvId === activeId && readerId !== user?._id?.toString()) {
        setMessages((prev) =>
          prev.map((m) => (m.sender?._id === user?._id ? { ...m, isRead: true } : m))
        );
      }
    };

    const handleUserTyping = ({ conversationId: typingConvId }) => {
      if (typingConvId === activeId) {
        setOtherTyping(true);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
          setOtherTyping(false);
        }, 3000);
      }
    };

    const handleUserStopTyping = ({ conversationId: typingConvId }) => {
      if (typingConvId === activeId) {
        setOtherTyping(false);
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('new_message', handleNewMessage);
    socket.on('messages_read', handleMessagesRead);
    socket.on('user_typing', handleUserTyping);
    socket.on('user_stop_typing', handleUserStopTyping);

    return () => {
      if (activeId && socket.connected) {
        socket.emit('leave_conversation', { conversationId: activeId });
      }
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('new_message', handleNewMessage);
      socket.off('messages_read', handleMessagesRead);
      socket.off('user_typing', handleUserTyping);
      socket.off('user_stop_typing', handleUserStopTyping);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [activeId, user?._id]);

  const handleReconnect = () => {
    const socket = getSocket();
    if (socket && !socket.connected) {
      socket.connect();
    }
  };

  const activeOtherParticipant = activeConversation?.otherParticipant || null;
  const activeOtherId = activeOtherParticipant?._id || null;
  const isBlockedByMe = Boolean(activeOtherId && blockedIds.includes(activeOtherId));
  const isConversationBlocked =
    isBlockedByMe || Boolean(activeId && peerBlockedConvIds.includes(activeId));

  const handleSendMessage = async (e) => {
    if (e) e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || !activeId || sending || isConversationBlocked) return;

    setSending(true);
    setInputText('');
    setSafetyFeedback({ type: null, message: '' });

    const socket = getSocket();
    if (socket && activeId) {
      socket.emit('stop_typing', { conversationId: activeId });
    }

    try {
      const res = await chatService.sendMessage(activeId, trimmed);
      const savedMsg = res?.data?.message;

      if (savedMsg) {
        setMessages((prev) => {
          const exists = prev.some((m) => m._id === savedMsg._id);
          return exists ? prev : [...prev, savedMsg];
        });

        setConversations((prev) =>
          prev.map((c) =>
            c._id === activeId
              ? { ...c, lastMessage: savedMsg, lastMessageAt: savedMsg.createdAt }
              : c
          )
        );

        setTimeout(() => scrollToBottom(true), 50);
      }
    } catch (err) {
      setInputText(trimmed);
      if (err?.status === 403 && /block/i.test(err?.message || '')) {
        setPeerBlockedConvIds((prev) => (prev.includes(activeId) ? prev : [...prev, activeId]));
        setSafetyFeedback({
          type: 'error',
          message: err.message,
        });
      } else {
        setError(err.message || 'Failed to send message.');
      }
    } finally {
      setSending(false);
    }
  };

  const handleConfirmBlock = async (reason = '') => {
    if (!blockTarget?._id || blockLoading) return;
    setBlockLoading(true);
    setSafetyFeedback({ type: null, message: '' });
    try {
      await userService.blockUser(
        blockTarget._id,
        String(reason || '').trim().slice(0, 200) || 'Blocked from private chat'
      );
      setBlockedIds((prev) => (prev.includes(blockTarget._id) ? prev : [...prev, blockTarget._id]));
      setSafetyFeedback({
        type: 'success',
        message: `${blockTarget.fullName || 'Member'} has been blocked. Messaging is now disabled.`,
      });
      setBlockTarget(null);
    } catch (err) {
      setBlockTarget(null);
      setSafetyFeedback({
        type: 'error',
        message: err?.message || 'Could not block user.',
      });
    } finally {
      setBlockLoading(false);
    }
  };

  const handleUnblock = async (targetUser) => {
    if (!targetUser?._id || blockLoading) return;
    setBlockLoading(true);
    setSafetyFeedback({ type: null, message: '' });
    try {
      await userService.unblockUser(targetUser._id);
      setBlockedIds((prev) => prev.filter((id) => id !== targetUser._id));
      setPeerBlockedConvIds((prev) => prev.filter((id) => id !== activeId));
      setSafetyFeedback({
        type: 'success',
        message: `${targetUser.fullName || 'Member'} has been unblocked.`,
      });
    } catch (err) {
      setSafetyFeedback({
        type: 'error',
        message: err?.message || 'Could not unblock user.',
      });
    } finally {
      setBlockLoading(false);
    }
  };

  const handleInputChange = (e) => {
    setInputText(e.target.value);
    if (isConversationBlocked) return;

    const socket = getSocket();
    if (!socket || !activeId) return;

    const now = Date.now();
    if (now - lastTypingEmittedRef.current > 2000) {
      socket.emit('typing', { conversationId: activeId });
      lastTypingEmittedRef.current = now;
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleSelectConversation = (conv) => {
    setActiveId(conv._id);
    setActiveConversation(conv);
    setMobileView('chat');
    router.replace(`/chat?conversationId=${conv._id}`, { scroll: false });
  };

  const filteredConversations = conversations.filter((c) => {
    if (!searchTerm.trim()) return true;
    const name = c.otherParticipant?.fullName?.toLowerCase() || '';
    const eventTitle = c.event?.title?.toLowerCase() || '';
    const term = searchTerm.toLowerCase();
    return name.includes(term) || eventTitle.includes(term);
  });

  if (loadingConversations) {
    return <LoadingState message="Loading your conversations..." />;
  }

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-8">
      <div className="flex items-center justify-between gap-3">
        <BackButton fallbackHref="/matches" label="Back to Matches" />
        <Link
          href="/matches"
          className="text-xs font-bold text-[#123524] underline underline-offset-4"
        >
          View Matches →
        </Link>
      </div>

      {safetyFeedback.message && (
        <div
          role={safetyFeedback.type === 'error' ? 'alert' : 'status'}
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center gap-2.5 ${
            safetyFeedback.type === 'success'
              ? 'bg-[#C6E9D1] text-[#123524]'
              : 'bg-[#FEE2E2] text-[#991B1B]'
          }`}
        >
          {safetyFeedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{safetyFeedback.message}</span>
        </div>
      )}

      {error && (
        <ErrorState
          title="Chat Notice"
          message={error}
          onRetry={() => {
            setError('');
            loadConversations();
          }}
        />
      )}

      {conversations.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No conversations yet"
          description="Private chat unlocks automatically when you and another attendee mutually tag each other in a 24-hour mixer."
          action={
            <Link
              href="/matches"
              className="px-6 py-3 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-sm font-bold transition-colors"
            >
              View Mutual Matches
            </Link>
          }
        />
      ) : (
        <div className="bg-white border border-[#123524]/12 rounded-3xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[500px] md:h-[calc(100vh-12rem)] md:max-h-[760px]">
          {/* Left Match Conversation List */}
          <aside
            className={`md:col-span-4 border-r border-[#123524]/10 flex flex-col bg-white min-h-0 ${
              mobileView === 'chat' ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="p-4 border-b border-[#123524]/10">
              <div className="relative flex items-center">
                <Search
                  className="w-4 h-4 text-[#123524]/45 absolute left-3.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  placeholder="Search matches or events..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full rounded-2xl bg-[#F8F5EE] border border-[#123524]/12 pl-10 pr-3.5 py-2.5 text-xs text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
                />
              </div>
            </div>

            <div className="flex-1 divide-y divide-[#123524]/8 overflow-y-auto">
              {filteredConversations.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#123524]/60">
                  No matches fit your search.
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const person = conv.otherParticipant;
                  const isSelected = conv._id === activeId;

                  return (
                    <button
                      key={conv._id}
                      type="button"
                      onClick={() => handleSelectConversation(conv)}
                      className={`w-full text-left p-4 flex items-start gap-3 transition-colors cursor-pointer ${
                        isSelected ? 'bg-[#123524] text-[#F8F5EE]' : 'hover:bg-[#F8F5EE]'
                      }`}
                    >
                      <AvatarPhoto
                        src={person?.profilePicture}
                        name={person?.fullName || 'Match'}
                        sizeClass="w-11 h-11 text-xs"
                        shapeClass="rounded-2xl"
                        fallbackBgClass={
                          isSelected
                            ? 'bg-[#B5F261] text-[#123524]'
                            : 'bg-[#F6C5CC] text-[#123524]'
                        }
                      />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-display text-sm font-bold truncate ${
                              isSelected ? 'text-[#F8F5EE]' : 'text-[#123524]'
                            }`}
                          >
                            {person?.fullName || 'Match'}
                          </span>
                          <span
                            className={`text-[11px] shrink-0 tabular-nums ${
                              isSelected ? 'text-[#F8F5EE]/65' : 'text-[#123524]/55'
                            }`}
                          >
                            {formatMessageTime(conv.lastMessageAt)}
                          </span>
                        </div>
                        <p
                          className={`text-xs font-semibold truncate ${
                            isSelected ? 'text-[#B5F261]' : 'text-[#123524]/75'
                          }`}
                        >
                          {conv.event?.title || 'Shared Activity'}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p
                            className={`text-xs truncate ${
                              isSelected ? 'text-[#F8F5EE]/75' : 'text-[#123524]/65'
                            }`}
                          >
                            {conv.lastMessage?.content || 'Say hello to start chatting'}
                          </p>
                          {conv.unreadCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-[#B5F261] text-[#123524] text-[10px] font-extrabold shrink-0 tabular-nums">
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>

                      <ChevronRight
                        className="md:hidden w-4 h-4 opacity-50 self-center shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Active Chat Stream */}
          <section
            className={`md:col-span-8 flex flex-col justify-between bg-[#F8F5EE]/45 min-h-0 ${
              mobileView === 'list' ? 'hidden md:flex' : 'flex'
            }`}
          >
            {activeConversation ? (
              <>
                {/* Conversation Header */}
                <header className="bg-white border-b border-[#123524]/10 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileView('list')}
                      aria-label="Back to conversations"
                      className="md:hidden w-9 h-9 rounded-full flex items-center justify-center text-[#123524] hover:bg-[#F8F5EE] shrink-0"
                    >
                      <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        activeOtherId &&
                        setProfileTarget({
                          userId: activeOtherId,
                          initialUser: activeOtherParticipant,
                        })
                      }
                      className="flex items-center gap-3 min-w-0 text-left group cursor-pointer"
                    >
                      <AvatarPhoto
                        src={activeOtherParticipant?.profilePicture}
                        name={activeOtherParticipant?.fullName || 'Match'}
                        sizeClass="w-10 h-10 text-xs"
                        shapeClass="rounded-2xl"
                        fallbackBgClass="bg-[#F6C5CC] text-[#123524]"
                      />

                      <div className="min-w-0">
                        <h1 className="font-display text-sm sm:text-base font-bold text-[#123524] group-hover:underline truncate">
                          {activeOtherParticipant?.fullName || 'Mutual Match'}
                        </h1>
                        <p className="text-xs text-[#123524]/65 truncate">
                          {activeConversation.event?.title || 'Shared Event'}
                          {activeOtherParticipant?.city ? ` · ${activeOtherParticipant.city}` : ''}
                        </p>
                      </div>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {activeOtherId && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setReportTarget({
                              targetType: 'user',
                              targetId: activeOtherId,
                              targetLabel: activeOtherParticipant?.fullName || 'Member',
                            })
                          }
                          title="Report member"
                          aria-label="Report member"
                          className="p-2 rounded-full text-[#123524]/55 hover:text-[#991B1B] hover:bg-[#FEE2E2]/60 transition-colors cursor-pointer"
                        >
                          <Flag className="w-4 h-4" aria-hidden="true" />
                        </button>
                        {isBlockedByMe ? (
                          <button
                            type="button"
                            disabled={blockLoading}
                            onClick={() => handleUnblock(activeOtherParticipant)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#123524]/20 text-xs font-semibold text-[#123524] hover:bg-[#F8F5EE] cursor-pointer disabled:opacity-50"
                          >
                            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Unblock</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setBlockTarget(activeOtherParticipant)}
                            title="Block member"
                            aria-label="Block member"
                            className="p-2 rounded-full text-[#123524]/55 hover:text-[#991B1B] hover:bg-[#FEE2E2]/60 transition-colors cursor-pointer"
                          >
                            <ShieldBan className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </>
                    )}

                    {socketConnected ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C6E9D1] text-[#123524] text-[11px] font-bold shrink-0">
                        <span className="w-2 h-2 rounded-full bg-[#123524]" />
                        <span className="hidden sm:inline">Live</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleReconnect}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDE69A] text-[#123524] text-[11px] font-bold shrink-0 cursor-pointer"
                      >
                        <span>Reconnect</span>
                      </button>
                    )}
                  </div>
                </header>

                {/* Messages Stream */}
                <div className="flex-1 p-5 sm:p-6 flex flex-col gap-3.5 overflow-y-auto">
                  {loadingMessages ? (
                    <div className="h-full flex items-center justify-center">
                      <LoadingState message="Fetching recent messages..." />
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 gap-2.5">
                      <div className="w-12 h-12 rounded-2xl bg-[#C6E9D1] text-[#123524] flex items-center justify-center">
                        <MessageSquare className="w-6 h-6" aria-hidden="true" />
                      </div>
                      <h2 className="font-display text-lg font-bold text-[#123524]">
                        Say hello to {activeConversation.otherParticipant?.fullName || 'your match'}!
                      </h2>
                      <p className="text-xs sm:text-sm text-[#123524]/70 max-w-sm">
                        You both mutually tagged each other at &ldquo;
                        {activeConversation.event?.title || 'an activity'}&rdquo;. Start the
                        conversation!
                      </p>
                    </div>
                  ) : (
                    <>
                      {messages.map((msg, index) => {
                        const isSelf =
                          (msg.sender?._id
                            ? msg.sender._id.toString()
                            : msg.sender?.toString()) === user?._id?.toString();

                        const prevMsg = index > 0 ? messages[index - 1] : null;
                        const showDateSeparator =
                          !prevMsg ||
                          new Date(msg.createdAt).toDateString() !==
                            new Date(prevMsg.createdAt).toDateString();

                        return (
                          <React.Fragment key={msg._id || index}>
                            {showDateSeparator && (
                              <div className="self-center px-3 py-1 rounded-full bg-white border border-[#123524]/10 text-[10px] font-bold tracking-wider text-[#123524]/60">
                                {formatChatDateSeparator(msg.createdAt)}
                              </div>
                            )}

                            <div
                              className={`max-w-[85%] sm:max-w-md flex flex-col gap-1 ${
                                isSelf ? 'self-end items-end' : 'self-start items-start'
                              }`}
                            >
                              <div
                                className={`rounded-2xl px-4 py-3 text-sm break-words ${
                                  isSelf
                                    ? 'bg-[#123524] text-[#F8F5EE]'
                                    : 'bg-white border border-[#123524]/10 text-[#123524]'
                                }`}
                              >
                                {msg.content}
                              </div>

                              <div className="flex items-center gap-2 text-[11px] text-[#123524]/55">
                                <span className="tabular-nums">
                                  {formatMessageTime(msg.createdAt)}
                                </span>
                                {!isSelf && msg._id && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReportTarget({
                                        targetType: 'message',
                                        targetId: msg._id,
                                        targetLabel: `${
                                          msg.sender?.fullName ||
                                          activeOtherParticipant?.fullName ||
                                          'Member'
                                        }: "${String(msg.content || '').slice(0, 50)}${
                                          String(msg.content || '').length > 50 ? '...' : ''
                                        }"`,
                                      })
                                    }
                                    aria-label="Report message"
                                    className="inline-flex items-center gap-1 hover:text-[#991B1B] transition-colors cursor-pointer"
                                  >
                                    <Flag className="w-3 h-3" aria-hidden="true" />
                                    <span>Report</span>
                                  </button>
                                )}
                                {isSelf && (
                                  <span>
                                    {msg.isRead ? (
                                      <CheckCheck
                                        className="w-3.5 h-3.5 text-[#123524] inline"
                                        aria-label="Read"
                                      />
                                    ) : (
                                      <Check
                                        className="w-3.5 h-3.5 text-[#123524]/45 inline"
                                        aria-label="Sent"
                                      />
                                    )}
                                  </span>
                                )}
                              </div>
                            </div>
                          </React.Fragment>
                        );
                      })}

                      {otherTyping && (
                        <div className="flex items-center gap-2 text-xs text-[#123524]/65 italic">
                          <div className="flex gap-1">
                            <span className="w-1.5 h-1.5 bg-[#123524] rounded-full animate-bounce motion-reduce:animate-none" />
                            <span
                              className="w-1.5 h-1.5 bg-[#123524] rounded-full animate-bounce motion-reduce:animate-none"
                              style={{ animationDelay: '0.2s' }}
                            />
                            <span
                              className="w-1.5 h-1.5 bg-[#123524] rounded-full animate-bounce motion-reduce:animate-none"
                              style={{ animationDelay: '0.4s' }}
                            />
                          </div>
                          <span>
                            {activeConversation.otherParticipant?.fullName || 'Match'} is typing...
                          </span>
                        </div>
                      )}

                      <div ref={messagesEndRef} />
                    </>
                  )}
                </div>

                {isConversationBlocked && (
                  <div className="px-4 py-3 bg-[#FEE2E2] text-[#991B1B] text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {isBlockedByMe
                        ? `You blocked ${activeOtherParticipant?.fullName || 'this member'}. Unblock them to send messages again.`
                        : 'Messaging is unavailable because an account block is active between participants.'}
                    </span>
                    {isBlockedByMe && activeOtherParticipant && (
                      <button
                        type="button"
                        disabled={blockLoading}
                        onClick={() => handleUnblock(activeOtherParticipant)}
                        className="px-3 py-1 rounded-full bg-white text-[#123524] text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        Unblock
                      </button>
                    )}
                  </div>
                )}

                <form
                  onSubmit={handleSendMessage}
                  className="bg-white border-t border-[#123524]/10 p-3 sm:p-4 flex items-center gap-2.5"
                >
                  <input
                    id="chat-input"
                    type="text"
                    value={inputText}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    disabled={isConversationBlocked}
                    placeholder={
                      isConversationBlocked
                        ? 'Messaging disabled while blocked'
                        : `Message ${activeOtherParticipant?.fullName || 'your match'}...`
                    }
                    maxLength={2000}
                    className="flex-1 rounded-full bg-[#F8F5EE] border border-[#123524]/15 px-4 py-3 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524] disabled:opacity-55 disabled:cursor-not-allowed"
                  />

                  <button
                    type="submit"
                    disabled={!inputText.trim() || sending || isConversationBlocked}
                    aria-label="Send message"
                    className="px-5 py-3 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-sm font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center gap-2">
                <MessageSquare className="w-10 h-10 text-[#123524]/30" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold text-[#123524]">
                  Select a Conversation
                </h2>
                <p className="text-xs text-[#123524]/65 max-w-xs">
                  Pick a mutual match from the left sidebar to read message history or send a new
                  message.
                </p>
              </div>
            )}
          </section>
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
          if (!blocked) {
            setPeerBlockedConvIds((prev) => prev.filter((id) => id !== activeId));
          }
        }}
        onReportUser={(target) =>
          setReportTarget({
            targetType: 'user',
            targetId: target._id,
            targetLabel: target.fullName,
          })
        }
      />

      <ConfirmDialog
        isOpen={Boolean(blockTarget)}
        title={`Block ${blockTarget?.fullName || 'this member'}?`}
        description="Blocking disables sending and receiving messages in this conversation and prevents mixer interactions."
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
        targetType={reportTarget?.targetType}
        targetId={reportTarget?.targetId}
        targetLabel={reportTarget?.targetLabel}
        onClose={() => setReportTarget(null)}
      />
    </div>
  );
}

export default function ChatPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={<LoadingState message="Loading chat..." />}>
        <ChatContent />
      </Suspense>
    </ProtectedRoute>
  );
}
