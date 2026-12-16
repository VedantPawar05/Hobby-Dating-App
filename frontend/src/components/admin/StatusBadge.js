'use client';

import React from 'react';

const STATUS_STYLES = {
  active: 'bg-[#C6E9D1] text-[#123524]',
  approved: 'bg-[#B5F261] text-[#123524]',
  confirmed: 'bg-[#C6E9D1] text-[#123524]',
  checked_in: 'bg-[#B5F261] text-[#123524]',
  published: 'bg-[#B5F261] text-[#123524]',
  resolved: 'bg-[#C6E9D1] text-[#123524]',
  succeeded: 'bg-[#B5F261] text-[#123524]',
  refunded: 'bg-[#C5E0FD] text-[#123524]',
  pending: 'bg-[#FDE69A] text-[#123524]',
  pending_payment: 'bg-[#FDE69A] text-[#123524]',
  open: 'bg-[#FDE69A] text-[#123524]',
  under_review: 'bg-[#FDE69A] text-[#123524]',
  suspended: 'bg-[#FEE2E2] text-[#991B1B]',
  rejected: 'bg-[#FEE2E2] text-[#991B1B]',
  failed: 'bg-[#FEE2E2] text-[#991B1B]',
  cancelled: 'bg-[#F6C5CC] text-[#123524]',
  not_required: 'bg-[#F8F5EE] text-[#123524]/70 border border-[#123524]/10',
  none: 'bg-[#F8F5EE] text-[#123524]/70 border border-[#123524]/10',
  unavailable: 'bg-[#F8F5EE] text-[#123524]/70 border border-[#123524]/10',
  draft: 'bg-[#F8F5EE] text-[#123524] border border-[#123524]/15',
  dismissed: 'bg-[#F8F5EE] text-[#123524]/70 border border-[#123524]/10',
  completed: 'bg-[#C5E0FD] text-[#123524]',
  admin: 'bg-[#F6C5CC] text-[#123524]',
  organizer: 'bg-[#C6E9D1] text-[#123524]',
  user: 'bg-[#F8F5EE] text-[#123524] border border-[#123524]/10',
};

export function StatusBadge({ value, label }) {
  const key = String(value || '').toLowerCase();
  const style =
    STATUS_STYLES[key] ||
    'bg-[#F8F5EE] text-[#123524] border border-[#123524]/15';
  const display = label || String(value || '').replace(/_/g, ' ');

  return (
    <span
      className={`inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold capitalize ${style}`}
    >
      {display}
    </span>
  );
}

export default StatusBadge;
