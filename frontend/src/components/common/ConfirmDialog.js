'use client';

import React, { useState, useEffect } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import Button from './Button.js';

export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  showReason = false,
  requireReason = false,
  reasonLabel = 'Moderation Reason',
  reasonPlaceholder = 'Enter a brief reason (minimum 3 characters)...',
  loading = false,
  onConfirm,
  onClose,
}) {
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setValidationError('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirmClick = () => {
    const trimmed = reason.trim();
    if (requireReason && trimmed.length < 3) {
      setValidationError('Please provide a reason of at least 3 characters.');
      return;
    }
    onConfirm(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-text/40 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-light-surface-container border border-light-outline-variant rounded-xl max-w-md w-full shadow-[0_16px_36px_-8px_rgba(23,35,31,0.14)] overflow-hidden">
        <div className="px-6 py-4 border-b border-light-outline-variant flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div
              className={`w-8 h-8 rounded flex items-center justify-center ${
                confirmVariant === 'danger'
                  ? 'bg-light-error-container text-light-error'
                  : 'bg-sage-secondary text-deep-emerald'
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
            </div>
            <h3 className="font-title text-title-md text-charcoal-text">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-1.5 rounded text-light-on-surface-variant hover:text-charcoal-text hover:bg-sage-secondary"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-body-md text-light-on-surface-variant leading-relaxed">{description}</p>

          {showReason && (
            <div>
              <label className="block mb-1.5 font-label text-label-md uppercase tracking-wider text-charcoal-text">
                {reasonLabel} {requireReason && <span className="text-light-error">*</span>}
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (validationError) setValidationError('');
                }}
                placeholder={reasonPlaceholder}
                className="w-full px-3.5 py-2.5 text-body-md bg-light-surface-container border border-light-outline rounded text-charcoal-text placeholder:text-light-on-surface-variant focus:outline-none focus:ring-2 focus:ring-sage-secondary focus:border-emerald-primary"
              />
              {validationError && (
                <p className="mt-1.5 text-label-md text-light-error">{validationError}</p>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-light-surface border-t border-light-outline-variant flex items-center justify-end gap-2.5">
          <Button variant="outline" size="sm" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={confirmVariant}
            size="sm"
            loading={loading}
            onClick={handleConfirmClick}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmDialog;
