'use client';

import React from 'react';

export function Tabs({
  tabs = [],
  activeTab,
  onChange,
  ariaLabel = 'Section tabs',
  className = '',
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-full border border-[#123524]/12 ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#123524] ${
              isActive
                ? 'bg-[#123524] text-[#F8F5EE]'
                : 'text-[#123524]/75 hover:text-[#123524] hover:bg-[#F8F5EE]'
            }`}
          >
            {tab.label}
            {typeof tab.count === 'number' ? ` (${tab.count})` : ''}
          </button>
        );
      })}
    </div>
  );
}

export default Tabs;
