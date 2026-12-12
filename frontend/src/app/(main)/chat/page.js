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

  const scrollToBottom = (smooth = true) => {
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
  };

  // 1. Load user's conversations list and blocked users
  const loadConversations = useCallback(async () => {
    try {
      const [res, blockedRes] = await Promise.all([
        chatService.getConversations({ page: 1, limit: 50 }),
        userService.getBlockedUsers({ limit: 100 }).catch(() => null),
      ]);
      const convs = res?.data?.conversations || [];
      setConversations(convs);
      if (Array.isArray(blockedRes?.data?.blockedUsers)) {
        setBlockedIds(blockedRes.data.blockedUsers.map((u) => u._id));
      }
      return convs;
    } catch (err) {
      setError(err.message || 'Unable to load conversations.');
      return [];
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  // 2. Initial load: handle ?matchId=... or ?conversationId=...
  useEffect(() => {
    let isMounted = true;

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
      }
    }

    initialize();

    return () => {
      isMounted = false;
    };
  }, [matchIdParam, conversationIdParam, loadConversations]);

  // 3. Load messages when activeId changes
  useEffect(() => {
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

  // 4. Socket.io event listeners & connection status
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

  // 5. Send message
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

  // 6. Typing status dispatch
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
    <div className="max-w-6xl mx-auto flex flex-col gap-4 pb-8">
      <div className="flex items-center justify-between">
        <BackButton fallbackHref="/matches" label="Back to Matches" />
        <Link
          href="/matches"
          className="font-label text-label-md text-light-primary hover:underline"
        >
          View Matches →
        </Link>
      </div>

      {safetyFeedback.message && (
        <div
          role={safetyFeedback.type === 'error' ? 'alert' : 'status'}
          className={`p-3.5 rounded-lg text-body-sm flex items-center gap-2.5 border ${
            safetyFeedback.type === 'success'
              ? 'bg-primary-95 border-emerald-primary/40 text-deep-emerald'
              : 'bg-light-error-container border-light-error/40 text-light-on-error-container'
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
              className="px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors"
            >
              View Mutual Matches
            </Link>
          }
        />
      ) : (
        <div className="bg-light-surface-container border border-light-outline-variant rounded-xl overflow-hidden shadow-sm grid grid-cols-1 md:grid-cols-12 min-h-[600px] md:h-[680px]">
          {/* Left Conversation Sidebar matching ChatDesktop & MobileChatList */}
          <aside
            className={`md:col-span-4 border-r border-light-outline-variant flex flex-col bg-light-surface-container min-h-0 ${
              mobileView === 'chat' ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="p-4 border-b border-light-outline-variant">
              <div className="relative flex items-center">
                <Search
                  className="w-4 h-4 text-light-on-surface-variant absolute left-3 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  placeholder="Search matches or events..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full rounded border border-light-outline bg-light-surface pl-9 pr-3 py-2 text-body-sm text-charcoal-text placeholder:text-light-on-surface-variant focus:border-emerald-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
                />
              </div>
            </div>

            <div className="flex-1 divide-y divide-light-outline-variant overflow-y-auto">
              {filteredConversations.length === 0 ? (
                <div className="p-6 text-center text-body-sm text-light-on-surface-variant">
                  No matches fit your search.
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const person = conv.otherParticipant;
                  const isSelected = conv._id === activeId;
                  const initials = person?.fullName
                    ? person.fullName
                        .split(' ')
                        .map((n) => n.charAt(0))
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()
                    : 'M';

                  return (
                    <button
                      key={conv._id}
                      type="button"
                      onClick={() => handleSelectConversation(conv)}
                      className={`w-full text-left p-4 flex items-start gap-3 transition-colors ${
                        isSelected
                          ? 'bg-sage-secondary border-l-4 border-emerald-primary'
                          : 'hover:bg-light-surface'
                      }`}
                    >
                      {person?.profilePicture ? (
                        <img
                          src={person.profilePicture}
                          alt={person.fullName}
                          className="w-11 h-11 sm:w-12 sm:h-12 rounded-full object-cover border border-light-outline-variant shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-coral-95 text-coral-20 border border-coral-match flex items-center justify-center font-bold shrink-0">
                          {initials}
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-title text-title-md text-charcoal-text truncate">
                            {person?.fullName || 'Match'}
                          </span>
                          <span className="text-body-sm text-light-on-surface-variant shrink-0">
                            {formatMessageTime(conv.lastMessageAt)}
                          </span>
                        </div>
                        <p className="text-body-sm text-deep-emerald font-medium truncate">
                          {conv.event?.title || 'Shared Activity'}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p className="text-body-sm text-light-on-surface-variant truncate">
                            {conv.lastMessage?.content || 'Say hello to start chatting'}
                          </p>
                          {conv.unreadCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-coral-match text-coral-20 font-label text-[11px] font-bold shrink-0">
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>

                      <ChevronRight
                        className="md:hidden w-4 h-4 text-light-on-surface-variant self-center shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Active Chat Stream matching ChatDesktop & MobileChatThread */}
          <section
            className={`md:col-span-8 flex flex-col justify-between bg-light-surface min-h-0 ${
              mobileView === 'list' ? 'hidden md:flex' : 'flex'
            }`}
          >
            {activeConversation ? (
              <>
                {/* Conversation Header */}
                <header className="bg-light-surface-container border-b border-light-outline-variant px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileView('list')}
                      aria-label="Back to conversations"
                      className="md:hidden w-9 h-9 rounded-full flex items-center justify-center text-charcoal-text hover:bg-sage-secondary shrink-0"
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
                      className="flex items-center gap-2.5 sm:gap-3 min-w-0 text-left group"
                    >
                      {activeOtherParticipant?.profilePicture ? (
                        <img
                          src={activeOtherParticipant.profilePicture}
                          alt={activeOtherParticipant.fullName}
                          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border border-light-outline-variant shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-coral-95 text-coral-20 flex items-center justify-center font-bold text-label-md shrink-0">
                          {activeOtherParticipant?.fullName
                            ?.split(' ')
                            .map((n) => n.charAt(0))
                            .slice(0, 2)
                            .join('')
                            .toUpperCase() || 'M'}
                        </div>
                      )}

                      <div className="min-w-0">
                        <h1 className="font-title text-title-md text-charcoal-text group-hover:text-light-primary transition-colors truncate">
                          {activeOtherParticipant?.fullName || 'Mutual Match'}
                        </h1>
                        <p className="text-label-sm sm:text-body-sm text-light-on-surface-variant truncate">
                          {activeConversation.event?.title || 'Shared Event'}
                          {activeOtherParticipant?.city
                            ? ` · ${activeOtherParticipant.city}`
                            : ''}
                        </p>
                      </div>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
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
                          className="p-2 rounded-md text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container transition-colors"
                        >
                          <Flag className="w-4 h-4" aria-hidden="true" />
                        </button>
                        {isBlockedByMe ? (
                          <button
                            type="button"
                            disabled={blockLoading}
                            onClick={() => handleUnblock(activeOtherParticipant)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-light-outline text-charcoal-text hover:bg-sage-secondary font-label text-label-sm disabled:opacity-50"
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
                            className="p-2 rounded-md text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container transition-colors"
                          >
                            <ShieldBan className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </>
                    )}

                    {socketConnected ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm shrink-0">
                        <span className="w-2 h-2 rounded-full bg-emerald-primary" />
                        <span className="hidden sm:inline">Connected</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleReconnect}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-95 text-tertiary-20 border border-warm-amber font-label text-label-sm shrink-0"
                      >
                        <span>Reconnect</span>
                      </button>
                    )}
                  </div>
                </header>

                {/* Messages Stream */}
                <div className="flex-1 p-4 sm:p-6 flex flex-col gap-3.5 sm:gap-4 overflow-y-auto">
                  {loadingMessages ? (
                    <div className="h-full flex items-center justify-center">
                      <LoadingState message="Fetching recent messages..." />
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 gap-2">
                      <div className="w-12 h-12 rounded-full bg-sage-secondary text-deep-emerald flex items-center justify-center">
                        <MessageSquare className="w-6 h-6" aria-hidden="true" />
                      </div>
                      <h2 className="font-title text-title-md text-charcoal-text">
                        Say hello to {activeConversation.otherParticipant?.fullName || 'your match'}!
                      </h2>
                      <p className="text-body-sm text-light-on-surface-variant max-w-sm">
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
                              <div className="self-center px-3 py-1 rounded-full bg-light-surface-container border border-light-outline-variant text-label-sm text-light-on-surface-variant">
                                {formatChatDateSeparator(msg.createdAt)}
                              </div>
                            )}

                            <div
                              className={`max-w-[85%] sm:max-w-md flex flex-col gap-1 ${
                                isSelf ? 'self-end items-end' : 'self-start items-start'
                              }`}
                            >
                              <div
                                className={`rounded-lg px-3.5 sm:px-4 py-2.5 sm:py-3 text-body-md break-words ${
                                  isSelf
                                    ? 'bg-light-primary text-light-on-primary'
                                    : 'bg-light-surface-container border border-light-outline-variant text-charcoal-text'
                                }`}
                              >
                                {msg.content}
                              </div>

                              <div className="flex items-center gap-2 text-label-sm text-light-on-surface-variant">
                                <span>{formatMessageTime(msg.createdAt)}</span>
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
                                    className="inline-flex items-center gap-1 hover:text-light-error transition-colors"
                                  >
                                    <Flag className="w-3 h-3" aria-hidden="true" />
                                    <span>Report</span>
                                  </button>
                                )}
                                {isSelf && (
                                  <span>
                                    {msg.isRead ? (
                                      <CheckCheck
                                        className="w-3.5 h-3.5 text-emerald-primary inline"
                                        aria-label="Read"
                                      />
                                    ) : (
                                      <Check
                                        className="w-3.5 h-3.5 text-light-on-surface-variant inline"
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
                        <div className="flex items-center gap-2 text-body-sm text-light-on-surface-variant italic">
                          <div className="flex gap-1">
                            <span className="w-1.5 h-1.5 bg-emerald-primary rounded-full animate-bounce" />
                            <span
                              className="w-1.5 h-1.5 bg-emerald-primary rounded-full animate-bounce"
                              style={{ animationDelay: '0.2s' }}
                            />
                            <span
                              className="w-1.5 h-1.5 bg-emerald-primary rounded-full animate-bounce"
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

                {/* Blocked State Banner */}
                {isConversationBlocked && (
                  <div className="px-4 py-2.5 bg-light-error-container border-t border-light-error/30 text-light-on-error-container text-body-sm flex flex-wrap items-center justify-between gap-2">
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
                        className="px-3 py-1 rounded bg-light-surface-container border border-light-outline text-charcoal-text font-label text-label-sm hover:bg-light-surface disabled:opacity-50"
                      >
                        Unblock
                      </button>
                    )}
                  </div>
                )}

                {/* Compose Form */}
                <form
                  onSubmit={handleSendMessage}
                  className="bg-light-surface-container border-t border-light-outline-variant p-3 sm:p-4 flex items-center gap-2 sm:gap-3"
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
                    className="flex-1 rounded-full sm:rounded-md border border-light-outline bg-light-surface px-4 py-2.5 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:border-emerald-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary disabled:opacity-55 disabled:cursor-not-allowed"
                  />

                  <button
                    type="submit"
                    disabled={!inputText.trim() || sending || isConversationBlocked}
                    aria-label="Send message"
                    className="w-11 h-11 sm:w-auto sm:h-auto sm:px-5 sm:py-2.5 rounded-full sm:rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg inline-flex items-center justify-center gap-2 shrink-0 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <span className="hidden sm:inline">Send</span>
                    <Send className="w-4 h-4" aria-hidden="true" />
                  </button>
                </form>
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center gap-2">
                <MessageSquare
                  className="w-10 h-10 text-light-outline"
                  aria-hidden="true"
                />
                <h2 className="font-title text-title-md text-charcoal-text">
                  Select a Conversation
                </h2>
                <p className="text-body-sm text-light-on-surface-variant max-w-xs">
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
