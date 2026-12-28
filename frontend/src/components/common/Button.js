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
    'inline-flex items-center justify-center font-label font-semibold rounded-full transition-all duration-state-change ease-state-change active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8F5EE] disabled:opacity-45 disabled:cursor-not-allowed disabled:active:scale-100 cursor-pointer';

  const variants = {
    primary:
      'bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] focus-visible:ring-[#123524] shadow-sm',
    lime:
      'bg-[#B5F261] text-[#123524] font-bold hover:bg-[#C6F67F] focus-visible:ring-[#123524]',
    secondary:
      'bg-[#C6E9D1] text-[#123524] border border-[#123524]/15 hover:bg-[#B2DFC1] focus-visible:ring-[#123524]',
    outline:
      'border border-[#123524]/20 text-[#123524] bg-white hover:bg-[#F8F5EE] focus-visible:ring-[#123524]',
    ghost:
      'text-[#123524]/75 hover:text-[#123524] hover:bg-[#123524]/10 focus-visible:ring-[#123524]',
    danger:
      'bg-[#BA1A1A] text-white hover:bg-[#991B1B] focus-visible:ring-[#BA1A1A] shadow-sm',
  };

  const sizes = {
    sm: 'px-4 py-2 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-7 py-3.5 text-sm',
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
