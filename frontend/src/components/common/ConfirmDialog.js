'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import Button from './Button.js';

export function ConfirmDialog({
  isOpen,
  title,
  description,
  targetSummary = null,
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
  const lockRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setValidationError('');
      lockRef.current = false;
    }
  }, [isOpen]);

  useEffect(() => {
    if (!loading) {
      lockRef.current = false;
    }
  }, [loading]);

  if (!isOpen) return null;

  const handleConfirmClick = () => {
    if (loading || lockRef.current) return;
    const trimmed = reason.trim();
    if (requireReason && trimmed.length < 3) {
      setValidationError('Please provide a reason of at least 3 characters.');
      return;
    }
    lockRef.current = true;
    onConfirm(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D261A]/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-[#123524]/15 rounded-3xl max-w-md w-full shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#123524]/10 bg-[#F8F5EE] flex items-center justify-between">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                confirmVariant === 'danger'
                  ? 'bg-[#FEE2E2] text-[#991B1B]'
                  : 'bg-[#C6E9D1] text-[#123524]'
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
            </div>
            <h3 className="font-display text-lg font-bold text-[#123524] leading-snug truncate">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-1.5 rounded-full text-[#123524]/60 hover:text-[#123524] hover:bg-white cursor-pointer shrink-0"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {targetSummary && (
            <div className="rounded-2xl bg-[#F8F5EE] border border-[#123524]/12 p-3.5 space-y-1 text-xs">
              {targetSummary.name && (
                <p className="font-bold text-[#123524] text-sm">{targetSummary.name}</p>
              )}
              {targetSummary.detail && (
                <p className="text-[#123524]/70">{targetSummary.detail}</p>
              )}
              {targetSummary.actionSummary && (
                <p className="pt-1 font-semibold text-[#123524]">
                  Action: {targetSummary.actionSummary}
                </p>
              )}
            </div>
          )}

          <p className="text-sm text-[#123524]/80 leading-relaxed">{description}</p>

          {showReason && (
            <div>
              <label className="block mb-1.5 text-xs font-bold uppercase tracking-wider text-[#123524]">
                {reasonLabel} {requireReason && <span className="text-[#BA1A1A]">*</span>}
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (validationError) setValidationError('');
                }}
                placeholder={reasonPlaceholder}
                className="w-full px-4 py-3 text-sm bg-[#F8F5EE] border border-[#123524]/15 rounded-2xl text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
              {validationError && (
                <p className="mt-1.5 text-xs font-medium text-[#BA1A1A]">{validationError}</p>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-[#F8F5EE] border-t border-[#123524]/10 flex items-center justify-end gap-2.5">
          <Button variant="outline" size="sm" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={confirmVariant === 'danger' ? 'danger' : 'primary'}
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
