'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

/**
 * Pill Back button matching AI Studio InnerPageHeader.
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
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#123524]/15 text-xs font-semibold text-[#123524] hover:bg-[#123524] hover:text-[#F8F5EE] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#123524] ${className}`}
    >
      <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

export default BackButton;
