'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { ShieldAlert, ArrowLeft, Clock, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import adminService from '../../services/admin.service.js';
import LoadingState from '../common/LoadingState.js';
import Button from '../common/Button.js';

function formatCountdown(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function AdminRoute({ children }) {
  const { user, isAuthenticated, loading, logout, updateSessionToken } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const [sessionExpiresAtMs, setSessionExpiresAtMs] = useState(null);
  const [warningThresholdMs, setWarningThresholdMs] = useState(2 * 60 * 1000);
  const [remainingMs, setRemainingMs] = useState(null);
  const [extending, setExtending] = useState(false);
  const expiringRef = useRef(false);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [isAuthenticated, loading, router, pathname]);

  const handleSessionExpired = useCallback(async () => {
    if (expiringRef.current) return;
    expiringRef.current = true;
    await logout();
    router.replace('/login?sessionExpired=true');
  }, [logout, router]);

  const syncAdminSession = useCallback(async () => {
    if (!isAuthenticated || user?.role !== 'admin') return;
    try {
      const res = await adminService.getAdminSession();
      const data = res?.data;
      if (!data) return;
      if (data.active === false || data.remainingMs === 0) {
        await handleSessionExpired();
        return;
      }
      if (data.warningThresholdMs) {
        setWarningThresholdMs(data.warningThresholdMs);
      }
      if (data.remainingMs != null) {
        const targetMs = Date.now() + Number(data.remainingMs);
        setSessionExpiresAtMs(targetMs);
        setRemainingMs(Number(data.remainingMs));
      } else if (data.expiresAt) {
        const parsed = new Date(data.expiresAt).getTime();
        if (!Number.isNaN(parsed)) {
          setSessionExpiresAtMs(parsed);
          setRemainingMs(Math.max(0, parsed - Date.now()));
        }
      }
    } catch {
      // Any ADMIN_SESSION_EXPIRED 401 is handled via the global event listener below.
    }
  }, [isAuthenticated, user?.role, handleSessionExpired]);

  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'admin') return undefined;

    expiringRef.current = false;
    syncAdminSession();

    const pollId = setInterval(syncAdminSession, 30000);
    const onExpiredEvent = () => {
      handleSessionExpired();
    };
    window.addEventListener('vibemeet:admin-session-expired', onExpiredEvent);

    return () => {
      clearInterval(pollId);
      window.removeEventListener('vibemeet:admin-session-expired', onExpiredEvent);
    };
  }, [isAuthenticated, user?.role, syncAdminSession, handleSessionExpired]);

  useEffect(() => {
    if (!sessionExpiresAtMs || !isAuthenticated || user?.role !== 'admin') return undefined;

    const tickId = setInterval(() => {
      const left = Math.max(0, sessionExpiresAtMs - Date.now());
      setRemainingMs(left);
      if (left <= 0) {
        handleSessionExpired();
      }
    }, 1000);

    return () => clearInterval(tickId);
  }, [sessionExpiresAtMs, isAuthenticated, user?.role, handleSessionExpired]);

  const handleExtendSession = async () => {
    setExtending(true);
    try {
      const res = await adminService.extendAdminSession();
      const data = res?.data;
      if (data?.token) {
        updateSessionToken(data.token);
      }
      if (data?.remainingMs != null) {
        setSessionExpiresAtMs(Date.now() + Number(data.remainingMs));
        setRemainingMs(Number(data.remainingMs));
      } else {
        await syncAdminSession();
      }
    } catch {
      await handleSessionExpired();
    } finally {
      setExtending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] bg-light-surface flex items-center justify-center">
        <LoadingState message="Verifying admin privileges..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (user?.role !== 'admin') {
    return (
      <div className="min-h-[70vh] bg-light-surface flex items-center justify-center px-4 py-12">
        <div className="max-w-lg w-full bg-light-surface-container border border-light-outline-variant rounded-xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-light-error-container text-light-on-error-container flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-primary-20">Admin Access Restricted</h1>
          <p className="text-sm text-primary-30 leading-relaxed">
            This area is restricted to authorized VibeMeet administrators. Your current account
            role (<span className="font-semibold text-primary-20">{user?.role || 'user'}</span>)
            does not have permission to view this dashboard.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <Link href="/events">
              <Button variant="primary" size="sm">
                <ArrowLeft className="w-4 h-4 mr-1.5" />
                Back to Activities
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const showTimeoutWarning =
    remainingMs !== null && remainingMs > 0 && remainingMs <= warningThresholdMs;

  return (
    <>
      {children}

      {showTimeoutWarning && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-session-timeout-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary-20/55 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-light-outline-variant bg-light-surface-container p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-tertiary-95 text-tertiary-20 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h2
                  id="admin-session-timeout-title"
                  className="font-display text-lg font-bold text-primary-20"
                >
                  Admin Session Expiring Soon
                </h2>
                <p className="text-sm text-primary-30 mt-1">
                  For security, your administrator session will end due to inactivity in{' '}
                  <span className="font-mono font-bold text-tertiary-20">
                    {formatCountdown(remainingMs)}
                  </span>
                  .
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={extending}
                onClick={async () => {
                  await logout();
                  router.replace('/login');
                }}
              >
                <LogOut className="w-3.5 h-3.5 mr-1.5" />
                Sign Out
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={extending}
                onClick={handleExtendSession}
              >
                Extend Session
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default AdminRoute;
