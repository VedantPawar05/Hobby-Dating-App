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
          className="block mb-1.5 font-label text-label-md uppercase tracking-wider text-charcoal-text"
        >
          {label} {required && <span className="text-light-error">*</span>}
        </label>
      )}
      <input
        id={inputId}
        type={type}
        required={required}
        className={`w-full px-3.5 py-2.5 text-body-md bg-light-surface-container border rounded transition-colors duration-state-change text-charcoal-text placeholder:text-light-on-surface-variant focus:outline-none focus:ring-2 disabled:bg-light-surface disabled:text-light-on-surface-variant ${
          error
            ? 'border-light-error focus:border-light-error focus:ring-error-95'
            : 'border-light-outline focus:border-emerald-primary focus:ring-sage-secondary'
        } ${className}`}
        {...props}
      />
      {error && <p className="mt-1.5 text-label-md text-light-error">{error}</p>}
      {helperText && !error && (
        <p className="mt-1 text-body-sm text-light-on-surface-variant">{helperText}</p>
      )}
    </div>
  );
}

export default Input;
