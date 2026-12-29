'use client';

import React from 'react';
import { Search, X } from 'lucide-react';

export function Input({
  label,
  error,
  helperText,
  id,
  type = 'text',
  className = '',
  required = false,
  ...props
}) {
  const inputId = id || props.name;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="block mb-1.5 text-xs font-semibold text-[#123524]"
        >
          {label} {required && <span className="text-[#BA1A1A]">*</span>}
        </label>
      )}
      <input
        id={inputId}
        type={type}
        required={required}
        className={`w-full px-4 py-3 text-sm bg-[#F8F5EE] border rounded-2xl transition-colors duration-state-change text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 disabled:opacity-60 ${
          error
            ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
            : 'border-[#123524]/15 focus:ring-[#123524]'
        } ${className}`}
        {...props}
      />
      {error && <p className="mt-1.5 text-xs font-medium text-[#BA1A1A]">{error}</p>}
      {helperText && !error && (
        <p className="mt-1 text-xs text-[#123524]/60">{helperText}</p>
      )}
    </div>
  );
}

export function Textarea({
  label,
  error,
  helperText,
  id,
  rows = 3,
  className = '',
  required = false,
  ...props
}) {
  const inputId = id || props.name;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="block mb-1.5 text-xs font-semibold text-[#123524]"
        >
          {label} {required && <span className="text-[#BA1A1A]">*</span>}
        </label>
      )}
      <textarea
        id={inputId}
        rows={rows}
        required={required}
        className={`w-full px-4 py-3 text-sm bg-[#F8F5EE] border rounded-2xl transition-colors duration-state-change text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 disabled:opacity-60 ${
          error
            ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
            : 'border-[#123524]/15 focus:ring-[#123524]'
        } ${className}`}
        {...props}
      />
      {error && <p className="mt-1.5 text-xs font-medium text-[#BA1A1A]">{error}</p>}
      {helperText && !error && (
        <p className="mt-1 text-xs text-[#123524]/60">{helperText}</p>
      )}
    </div>
  );
}

export function Select({
  label,
  error,
  helperText,
  id,
  children,
  className = '',
  required = false,
  ...props
}) {
  const inputId = id || props.name;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="block mb-1.5 text-xs font-semibold text-[#123524]"
        >
          {label} {required && <span className="text-[#BA1A1A]">*</span>}
        </label>
      )}
      <select
        id={inputId}
        required={required}
        className={`w-full px-4 py-3 text-sm bg-[#F8F5EE] border rounded-2xl transition-colors duration-state-change text-[#123524] focus:outline-none focus:ring-2 disabled:opacity-60 cursor-pointer ${
          error
            ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
            : 'border-[#123524]/15 focus:ring-[#123524]'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="mt-1.5 text-xs font-medium text-[#BA1A1A]">{error}</p>}
      {helperText && !error && (
        <p className="mt-1 text-xs text-[#123524]/60">{helperText}</p>
      )}
    </div>
  );
}

export function SearchInput({
  value = '',
  onChange,
  onClear,
  placeholder = 'Search...',
  ariaLabel = 'Search',
  className = '',
  ...props
}) {
  return (
    <div className={`relative flex items-center w-full ${className}`}>
      <Search
        className="w-4 h-4 text-[#123524]/45 absolute left-3.5 pointer-events-none"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="w-full rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] pl-10 pr-8 py-2.5 text-sm text-[#123524] placeholder:text-[#123524]/45 transition-colors focus:outline-none focus:ring-2 focus:ring-[#123524]"
        {...props}
      />
      {value && onClear && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="absolute right-3 text-[#123524]/50 hover:text-[#123524] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export default Input;
