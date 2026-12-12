'use client';

import React from 'react';

const STATUS_STYLES = {
  active: 'bg-primary-95 text-deep-emerald border-emerald-primary/40',
  approved: 'bg-primary-95 text-deep-emerald border-emerald-primary/40',
  confirmed: 'bg-primary-95 text-deep-emerald border-emerald-primary/40',
  checked_in: 'bg-sage-secondary text-deep-emerald border-emerald-primary/40',
  published: 'bg-primary-95 text-deep-emerald border-emerald-primary/40',
  resolved: 'bg-primary-95 text-deep-emerald border-emerald-primary/40',
  pending: 'bg-tertiary-95 text-tertiary-20 border-warm-amber/60',
  pending_payment: 'bg-tertiary-95 text-tertiary-20 border-warm-amber/60',
  open: 'bg-tertiary-95 text-tertiary-20 border-warm-amber/60',
  suspended: 'bg-light-error-container text-light-on-error-container border-light-error/30',
  rejected: 'bg-light-error-container text-light-on-error-container border-light-error/30',
  failed: 'bg-light-error-container text-light-on-error-container border-light-error/30',
  cancelled: 'bg-coral-95 text-coral-20 border-coral-match/40',
  succeeded: 'bg-primary-95 text-deep-emerald border-emerald-primary/40',
  not_required: 'bg-light-surface text-light-on-surface-variant border-light-outline-variant',
  refunded: 'bg-sage-secondary text-deep-emerald border-emerald-primary/40',
  none: 'bg-light-surface text-light-on-surface-variant border-light-outline-variant',
  unavailable: 'bg-light-surface text-light-on-surface-variant border-light-outline-variant',
  draft: 'bg-light-surface text-charcoal-text border-light-outline-variant',
  dismissed: 'bg-light-surface text-light-on-surface-variant border-light-outline-variant',
  completed: 'bg-sage-secondary text-primary-30 border-light-outline',
  under_review: 'bg-tertiary-95 text-tertiary-20 border-warm-amber/50',
  admin: 'bg-coral-95 text-coral-20 border-coral-match/40',
  organizer: 'bg-sage-secondary text-deep-emerald border-light-outline-variant',
  user: 'bg-light-surface text-charcoal-text border-light-outline-variant',
};

export function StatusBadge({ value, label }) {
  const key = String(value || '').toLowerCase();
  const style =
    STATUS_STYLES[key] ||
    'bg-light-surface text-charcoal-text border-light-outline-variant';
  const display = label || String(value || '').replace(/_/g, ' ');

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm border capitalize ${style}`}
    >
      {display}
    </span>
  );
}

export default StatusBadge;
