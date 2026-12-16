'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

const DEFAULT_TOAST_DURATION_MS = 3000;

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const counterRef = useRef(0);

  const clearTimer = useCallback((id) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
  }, []);

  const dismissToast = useCallback(
    (id) => {
      clearTimer(id);
      setToasts((prev) => prev.filter((item) => item.id !== id));
    },
    [clearTimer]
  );

  const showToast = useCallback(
    ({ message, type = 'success', key, duration = DEFAULT_TOAST_DURATION_MS }) => {
      const normalizedMessage = String(message || '').trim();
      if (!normalizedMessage) return null;

      const dedupeKey = key ? `${type}:${key}` : `${type}:${normalizedMessage}`;
      const id = `vm-toast-${++counterRef.current}`;

      setToasts((prev) => {
        const duplicate = prev.find(
          (t) => t.dedupeKey === dedupeKey || (t.type === type && t.message === normalizedMessage)
        );
        if (duplicate) {
          clearTimer(duplicate.id);
        }

        const filtered = prev.filter(
          (t) => t.dedupeKey !== dedupeKey && !(t.type === type && t.message === normalizedMessage)
        );
        const nextToast = { id, dedupeKey, type, message: normalizedMessage };
        return [...filtered.slice(-2), nextToast];
      });

      if (duration > 0) {
        const timer = setTimeout(() => {
          dismissToast(id);
        }, duration);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [clearTimer, dismissToast]
  );

  const showSuccess = useCallback(
    (message, options = {}) =>
      showToast({
        message,
        type: 'success',
        duration: DEFAULT_TOAST_DURATION_MS,
        ...options,
      }),
    [showToast]
  );

  const showError = useCallback(
    (message, options = {}) =>
      showToast({
        message,
        type: 'error',
        duration: 4000,
        ...options,
      }),
    [showToast]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, showSuccess, showError, dismissToast }}>
      {children}

      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-label="Notifications"
          className="fixed top-20 left-4 right-4 sm:left-auto sm:right-6 z-50 pointer-events-none flex flex-col gap-2.5 sm:w-full sm:max-w-sm"
        >
          {toasts.map((toast) => {
            const isError = toast.type === 'error';
            return (
              <div
                key={toast.id}
                role={isError ? 'alert' : 'status'}
                className={`pointer-events-auto flex items-center gap-3 px-4 py-3.5 rounded-2xl shadow-xl border transition-all duration-200 ${
                  isError
                    ? 'bg-[#FEE2E2] text-[#991B1B] border-[#BA1A1A]/25'
                    : 'bg-[#123524] text-[#F8F5EE] border-[#B5F261]/50'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    isError ? 'bg-[#BA1A1A]/15 text-[#991B1B]' : 'bg-[#B5F261] text-[#123524]'
                  }`}
                >
                  {isError ? (
                    <AlertCircle className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  )}
                </span>
                <p className="flex-1 text-sm font-semibold leading-snug">{toast.message}</p>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                    isError
                      ? 'text-[#991B1B]/70 hover:text-[#991B1B] hover:bg-[#BA1A1A]/10'
                      : 'text-[#F8F5EE]/70 hover:text-[#F8F5EE] hover:bg-white/10'
                  }`}
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => null,
      showSuccess: () => null,
      showError: () => null,
      dismissToast: () => {},
    };
  }
  return ctx;
}
