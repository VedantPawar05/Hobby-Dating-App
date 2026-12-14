'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

/**
 * Consistent inner-page navigation button.
 * Uses browser history when an in-app previous page exists; otherwise navigates to fallbackHref.
 */
export function BackButton({ fallbackHref = '/', label = 'Back', className = '' }) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== 'undefined') {
      const hasHistory = window.history.length > 1;
      const hasAppHistoryState = Number(window.history.state?.idx || 0) > 0;
      const hasSameOriginReferrer =
        Boolean(document.referrer) && document.referrer.startsWith(window.location.origin);

      if (hasHistory && (hasAppHistoryState || hasSameOriginReferrer)) {
        router.back();
        return;
      }
    }
    router.push(fallbackHref);
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      className={`inline-flex items-center gap-1.5 font-label text-label-lg text-light-on-surface-variant hover:text-charcoal-text transition-colors py-1.5 px-2.5 -ml-2.5 rounded hover:bg-sage-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary ${className}`}
    >
      <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

export default BackButton;
