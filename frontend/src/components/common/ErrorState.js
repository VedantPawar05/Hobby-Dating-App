'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, HelpCircle, LifeBuoy, RefreshCw } from 'lucide-react';
import Button from './Button.js';

const TECHNICAL_ERROR_PATTERN =
  /(TypeError|ReferenceError|SyntaxError|AxiosError|ECONNREFUSED|ERR_NETWORK|ETIMEDOUT|status code \d{3}|\bat\s+\S+\s*\(|stack)/i;

export function sanitizeErrorMessage(rawMessage) {
  const text = String(rawMessage || '').trim();
  if (!text || TECHNICAL_ERROR_PATTERN.test(text) || text.length > 220) {
    return 'We could not load this section right now. Please try again in a moment.';
  }
  return text;
}

export function ErrorState({
  title = 'Something went wrong',
  message = 'An unexpected error occurred while loading content.',
  guidance = 'If retrying does not work, check your internet connection, refresh the page, or reach out to VibeMeet Support.',
  onRetry,
}) {
  const [retrying, setRetrying] = useState(false);
  const safeMessage = sanitizeErrorMessage(message);

  const handleRetry = async () => {
    if (!onRetry || retrying) return;
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div
      role="alert"
      className="bg-white border border-[#F58FA3]/60 rounded-3xl py-10 px-6 flex flex-col items-center justify-center text-center max-w-lg mx-auto"
    >
      <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] text-[#991B1B] flex items-center justify-center mb-4">
        <AlertTriangle className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="font-display text-lg font-bold text-[#123524] mb-1.5">{title}</h3>
      <p className="text-sm text-[#123524]/80 max-w-sm mb-2 leading-relaxed">{safeMessage}</p>
      <p className="text-xs text-[#123524]/60 max-w-sm mb-5 leading-relaxed">{guidance}</p>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {onRetry && (
          <Button variant="primary" size="md" onClick={handleRetry} loading={retrying}>
            <RefreshCw className="w-4 h-4 mr-2" aria-hidden="true" />
            {retrying ? 'Retrying...' : 'Try Again'}
          </Button>
        )}
        <Link
          href="/faqs"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#123524]/15 bg-[#F8F5EE] text-[#123524] text-xs font-semibold hover:bg-[#C6E9D1]/50 transition-colors"
        >
          <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Browse FAQs</span>
        </Link>
        <Link
          href="/contact"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#123524]/15 bg-white text-[#123524] text-xs font-semibold hover:bg-[#F8F5EE] transition-colors"
        >
          <LifeBuoy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Contact Support</span>
        </Link>
      </div>
    </div>
  );
}

export default ErrorState;
