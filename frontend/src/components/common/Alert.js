'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

const ALERT_STYLES = {
  info: {
    container: 'bg-[#C5E0FD]/45 border-[#123524]/15 text-[#123524]',
    icon: Info,
    iconColor: 'text-[#123524]',
  },
  success: {
    container: 'bg-[#C6E9D1]/70 border-[#123524]/20 text-[#123524]',
    icon: CheckCircle2,
    iconColor: 'text-[#123524]',
  },
  warning: {
    container: 'bg-[#FDE69A]/75 border-[#123524]/20 text-[#123524]',
    icon: AlertTriangle,
    iconColor: 'text-[#9A5114]',
  },
  error: {
    container: 'bg-[#FEE2E2] border-[#BA1A1A]/25 text-[#991B1B]',
    icon: AlertCircle,
    iconColor: 'text-[#BA1A1A]',
  },
};

export function Alert({
  variant = 'info',
  title,
  children,
  onDismiss,
  className = '',
  role = 'status',
}) {
  const config = ALERT_STYLES[variant] || ALERT_STYLES.info;
  const Icon = config.icon;

  return (
    <div
      role={variant === 'error' ? 'alert' : role}
      className={`p-4 rounded-2xl border flex items-start justify-between gap-3 text-sm ${config.container} ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${config.iconColor}`} aria-hidden="true" />
        <div className="min-w-0 space-y-0.5">
          {title && <p className="font-display text-sm font-bold leading-snug">{title}</p>}
          <div className="text-xs sm:text-sm leading-relaxed">{children}</div>
        </div>
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className="p-1 rounded-full hover:bg-black/5 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export default Alert;
