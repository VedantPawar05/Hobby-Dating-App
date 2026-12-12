'use client';

import React, { useState, useEffect } from 'react';
import { Flag, X, CheckCircle2, AlertCircle } from 'lucide-react';
import reportService from '../../services/report.service.js';
import Button from './Button.js';

const PRESET_REASONS = {
  event: [
    'Misleading event details or location',
    'Suspicious or unsafe activity',
    'Spam or duplicate listing',
    'Inappropriate content',
  ],
  user: [
    'Harassment or inappropriate behavior',
    'Suspicious or fake profile',
    'Spam or solicitation',
    'Safety concern at event',
  ],
  message: [
    'Harassment or abusive language',
    'Spam or unwanted solicitation',
    'Inappropriate or explicit content',
    'Threats or safety concern',
  ],
};

export function ReportModal({ isOpen, targetType, targetId, targetLabel, onClose }) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setDetails('');
      setError('');
      setSubmitted(false);
    }
  }, [isOpen, targetId, targetType]);

  if (!isOpen) return null;

  const presets = PRESET_REASONS[targetType] || PRESET_REASONS.event;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      setError('Please select or enter a reason (at least 3 characters).');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await reportService.submitReport({
        targetType,
        targetId,
        reason: trimmedReason,
        details: details.trim(),
      });
      setSubmitted(true);
    } catch (err) {
      const firstValidation = err?.errors?.[0]?.message;
      setError(firstValidation || err.message || 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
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
            <div className="w-8 h-8 rounded bg-coral-95 text-coral-20 flex items-center justify-center">
              <Flag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-title text-title-md text-charcoal-text">
                Report{' '}
                {targetType === 'user'
                  ? 'Member'
                  : targetType === 'message'
                  ? 'Message'
                  : 'Activity'}
              </h3>
              {targetLabel && (
                <p className="text-body-sm text-light-on-surface-variant truncate max-w-[240px]">
                  {targetLabel}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-light-on-surface-variant hover:text-charcoal-text hover:bg-sage-secondary"
            aria-label="Close report modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-primary-95 text-deep-emerald flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="font-title text-title-lg text-charcoal-text">Report Submitted</h4>
              <p className="text-body-md text-light-on-surface-variant">
                Thank you for helping keep VibeMeet safe. Our moderation team will review your
                report.
              </p>
            </div>
            <Button variant="primary" size="md" onClick={onClose} className="w-full">
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div className="p-3 rounded bg-light-error-container border border-light-error/30 text-light-on-error-container text-body-sm flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-light-error shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-2">
              <label className="block font-label text-label-md uppercase tracking-wider text-charcoal-text">
                Quick Reasons
              </label>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setReason(preset);
                      setError('');
                    }}
                    className={`px-3 py-1.5 rounded-full text-label-md border transition-colors ${
                      reason === preset
                        ? 'bg-light-primary text-light-on-primary border-light-primary font-semibold'
                        : 'bg-sage-secondary border-light-outline-variant text-charcoal-text hover:border-emerald-primary'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block mb-1.5 font-label text-label-md uppercase tracking-wider text-charcoal-text">
                Reason <span className="text-light-error">*</span>
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Briefly describe the issue..."
                maxLength={200}
                required
                className="w-full px-3.5 py-2.5 text-body-md bg-light-surface-container border border-light-outline rounded text-charcoal-text placeholder:text-light-on-surface-variant focus:outline-none focus:ring-2 focus:ring-sage-secondary focus:border-emerald-primary"
              />
            </div>

            <div>
              <label className="block mb-1.5 font-label text-label-md uppercase tracking-wider text-charcoal-text">
                Additional Details (Optional)
              </label>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Share any context that helps moderators investigate..."
                maxLength={1000}
                className="w-full px-3.5 py-2.5 text-body-md bg-light-surface-container border border-light-outline rounded text-charcoal-text placeholder:text-light-on-surface-variant focus:outline-none focus:ring-2 focus:ring-sage-secondary focus:border-emerald-primary"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" size="sm" loading={submitting}>
                Submit Report
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default ReportModal;
