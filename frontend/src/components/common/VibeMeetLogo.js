import React from 'react';

/**
 * Canonical VibeMeet geometric brand mark and wordmark lockup.
 * Matches vibemeet_master_design_system.md & Stitch navigation exports.
 */
export function VibeMeetLogo({ showTagline = false, subtitle = '', size = 'md' }) {
  const iconBoxSize = size === 'lg' ? 'w-10 h-10 rounded-md' : 'w-8 h-8 rounded';
  const svgSize = size === 'lg' ? 'w-5 h-5' : 'w-4 h-4';
  const wordmarkSize = size === 'lg' ? 'text-headline-sm' : 'text-title-lg';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0">
      <div
        className={`${iconBoxSize} bg-emerald-primary border border-deep-emerald flex items-center justify-center shrink-0`}
      >
        <svg
          className={`${svgSize} text-light-on-primary`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 7l7 11 7-11" />
          <circle cx="12" cy="6" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={`font-headline ${wordmarkSize} font-extrabold text-charcoal-text tracking-tight`}
        >
          VIBEMEET
        </span>
        {(showTagline || subtitle) && (
          <span className="text-[11px] font-medium text-muted-text mt-0.5">
            {subtitle || 'Show Up. Connect Real.'}
          </span>
        )}
      </div>
    </div>
  );
}

export default VibeMeetLogo;
