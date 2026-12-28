'use client';

import React, { useState, useEffect } from 'react';
import { Flag, CheckCircle2, AlertCircle } from 'lucide-react';
import reportService from '../../services/report.service.js';
import Button from './Button.js';
import Modal from './Modal.js';
import Input, { Textarea } from './Input.js';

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
  photo: [
    'Photo shared without consent',
    'Inappropriate or explicit photo',
    'Spam or unrelated image',
    'Safety or privacy concern',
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

  const presets = PRESET_REASONS[targetType] || PRESET_REASONS.event;

  const targetTitle =
    targetType === 'user'
      ? 'Report Member'
      : targetType === 'message'
        ? 'Report Message'
        : targetType === 'photo'
          ? 'Report Photo'
          : 'Report Activity';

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
    <Modal isOpen={isOpen} onClose={onClose} title={targetTitle} maxWidth="max-w-md">
      {submitted ? (
        <div className="space-y-4 text-center py-2">
          <div className="w-12 h-12 rounded-full bg-[#C6E9D1] text-[#123524] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h4 className="font-display text-lg font-bold text-[#123524]">Report Submitted</h4>
            <p className="text-sm text-[#123524]/70 leading-relaxed">
              Thank you for helping keep VibeMeet safe. Our moderation team will review your
              report.
            </p>
          </div>
          <Button variant="primary" size="md" onClick={onClose} className="w-full">
            Done
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {targetLabel && (
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-[#F8F5EE] border border-[#123524]/10">
              <div className="w-7 h-7 rounded-full bg-[#F6C5CC]/60 text-[#640915] flex items-center justify-center shrink-0">
                <Flag className="w-3.5 h-3.5" />
              </div>
              <p className="text-xs font-semibold text-[#123524] truncate">{targetLabel}</p>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-2xl bg-[#FEE2E2] border border-[#BA1A1A]/25 text-[#991B1B] text-xs font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[#BA1A1A] shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#123524]">Quick Reasons</label>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setReason(preset);
                    setError('');
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    reason === preset
                      ? 'bg-[#123524] text-[#F8F5EE] border-[#123524]'
                      : 'bg-[#F8F5EE] border-[#123524]/15 text-[#123524] hover:border-[#123524]/35'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <Input
            label="Reason"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            placeholder="Briefly describe the issue..."
            maxLength={200}
            required
          />

          <Textarea
            label="Additional Details (Optional)"
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Share any context that helps moderators investigate..."
            maxLength={1000}
          />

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
    </Modal>
  );
}

export default ReportModal;
