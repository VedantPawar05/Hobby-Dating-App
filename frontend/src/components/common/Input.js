'use client';

import React from 'react';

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

export default Input;
