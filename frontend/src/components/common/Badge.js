'use client';

import React from 'react';

const BADGE_VARIANTS = {
  neutral: 'bg-[#EFECE3] text-[#123524] border-[#123524]/10',
  forest: 'bg-[#123524] text-[#F8F5EE] border-[#123524]',
  mint: 'bg-[#C6E9D1] text-[#123524] border-[#123524]/15',
  lime: 'bg-[#B5F261] text-[#123524] border-[#123524]/15',
  butter: 'bg-[#FDE69A] text-[#123524] border-[#123524]/12',
  citrus: 'bg-[#F7BA89]/45 text-[#123524] border-[#123524]/12',
  lilac: 'bg-[#C4BFF8]/55 text-[#123524] border-[#123524]/12',
  sky: 'bg-[#C5E0FD]/65 text-[#123524] border-[#123524]/12',
  danger: 'bg-[#FEE2E2] text-[#991B1B] border-[#BA1A1A]/20',
};

export function Badge({ children, variant = 'neutral', className = '', ...props }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-semibold leading-none whitespace-nowrap ${
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral
      } ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}

export default Badge;
