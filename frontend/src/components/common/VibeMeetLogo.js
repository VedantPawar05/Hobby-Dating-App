import React from 'react';

/**
 * VibeMeet logo mark & wordmark matching the Google AI Studio design system.
 * Preserves showTagline / subtitle / size / inverted props for flexible use on Cream or Deep Forest backgrounds.
 */
export function VibeMeetLogo({
  showTagline = false,
  subtitle = '',
  size = 'md',
  inverted = false,
}) {
  const iconDimension = size === 'lg' ? 36 : size === 'sm' ? 26 : 30;
  const wordmarkSize = size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-base' : 'text-lg';
  const textColor = inverted ? 'text-[#F8F5EE]' : 'text-[#123524]';
  const subtitleColor = inverted ? 'text-[#F8F5EE]/70' : 'text-[#123524]/65';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0">
      <svg
        width={iconDimension}
        height={iconDimension}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="32" height="32" rx="10" fill={inverted ? '#B5F261' : '#123524'} />
        <path
          d="M9 10.5L14.5 22L17.5 16L23 10.5"
          stroke={inverted ? '#123524' : '#B5F261'}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="22.5" cy="21" r="2.2" fill={inverted ? '#123524' : '#F7BA89'} />
      </svg>

      <div className="flex flex-col leading-none">
        <span className={`font-display ${wordmarkSize} font-extrabold tracking-tight ${textColor}`}>
          VibeMeet
        </span>
        {(showTagline || subtitle) && (
          <span className={`text-[11px] font-medium mt-0.5 ${subtitleColor}`}>
            {subtitle || 'Show Up. Connect Real.'}
          </span>
        )}
      </div>
    </div>
  );
}

export default VibeMeetLogo;
