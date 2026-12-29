'use client';

import React, { useId } from 'react';

export function Tooltip({ content, children, position = 'top', className = '' }) {
  const tooltipId = useId();

  if (!content) return children;

  const posClass =
    position === 'bottom'
      ? 'top-full mt-2 left-1/2 -translate-x-1/2'
      : 'bottom-full mb-2 left-1/2 -translate-x-1/2';

  return (
    <span className={`relative inline-flex group/tooltip ${className}`} aria-describedby={tooltipId}>
      {children}
      <span
        id={tooltipId}
        role="tooltip"
        className={`pointer-events-none absolute ${posClass} z-40 whitespace-nowrap rounded-xl bg-[#0D261A] px-2.5 py-1.5 text-[11px] font-semibold text-[#F8F5EE] shadow-lg opacity-0 scale-95 transition-all duration-150 group-hover/tooltip:opacity-100 group-hover/tooltip:scale-100 group-focus-within/tooltip:opacity-100 group-focus-within/tooltip:scale-100`}
      >
        {content}
      </span>
    </span>
  );
}

export default Tooltip;
