'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

export function Button({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  loading = false,
  onClick,
  ...props
}) {
  const baseStyles =
    'inline-flex items-center justify-center font-label font-semibold rounded-md transition-colors duration-state-change ease-state-change focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-45 disabled:cursor-not-allowed';

  const variants = {
    primary:
      'bg-light-primary text-light-on-primary hover:bg-deep-emerald focus-visible:ring-emerald-primary shadow-sm',
    secondary:
      'bg-sage-secondary text-deep-emerald border border-light-outline-variant hover:bg-secondary-90 focus-visible:ring-emerald-primary',
    outline:
      'border border-light-outline text-charcoal-text bg-light-surface-container hover:bg-sage-secondary focus-visible:ring-emerald-primary',
    ghost:
      'text-light-on-surface-variant hover:text-charcoal-text hover:bg-sage-secondary focus-visible:ring-emerald-primary',
    danger:
      'bg-light-error text-light-on-error hover:bg-error-30 focus-visible:ring-light-error shadow-sm',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-label-md',
    md: 'px-4 py-2 text-label-lg',
    lg: 'px-6 py-3 text-label-lg',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`${baseStyles} ${variants[variant] || variants.primary} ${
        sizes[size] || sizes.md
      } ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin shrink-0" />}
      {children}
    </button>
  );
}

export default Button;
