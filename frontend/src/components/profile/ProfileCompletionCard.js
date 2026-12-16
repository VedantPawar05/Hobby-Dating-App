'use client';

import React from 'react';
import { CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';

export const PROFILE_COMPLETION_STEPS = [
  { key: 'fullName', label: 'Full Name', weight: 10, tab: 'edit' },
  { key: 'email', label: 'Email Address', weight: 10, tab: 'overview' },
  { key: 'city', label: 'Home City', weight: 15, tab: 'edit' },
  { key: 'dateOfBirth', label: 'Date of Birth', weight: 10, tab: 'edit' },
  { key: 'gender', label: 'Gender', weight: 10, tab: 'edit' },
  { key: 'bio', label: 'Bio / About You', weight: 15, tab: 'edit' },
  { key: 'interests', label: 'Hobbies & Interests', weight: 15, tab: 'edit' },
  { key: 'profilePicture', label: 'Profile Picture', weight: 15, tab: 'edit' },
];

const FIELD_LABELS = Object.fromEntries(
  PROFILE_COMPLETION_STEPS.map((step) => [step.key, step.label])
);

export default function ProfileCompletionCard({ completion, onNavigateTab }) {
  if (!completion) return null;

  const { percentage = 0, isComplete = false, missingFields = [] } = completion;

  return (
    <div className="bg-white border border-[#123524]/12 rounded-3xl p-6 space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1.5 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-8 h-8 rounded-2xl bg-[#C6E9D1] text-[#123524] flex items-center justify-center">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </span>
            <h3 className="font-display text-base font-bold text-[#123524] tabular-nums">
              Profile Strength: {percentage}%
            </h3>
            {isComplete ? (
              <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-bold bg-[#B5F261] text-[#123524]">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Complete
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-bold bg-[#FDE69A] text-[#123524]">
                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                Action Recommended
              </span>
            )}
          </div>

          <p className="text-xs sm:text-sm text-[#123524]/70">
            {isComplete
              ? 'Your profile is completely filled out! Attendees and matches can see full details based on your privacy settings.'
              : 'Complete your bio, picture, and interests to improve mutual match connections in upcoming mixers.'}
          </p>
        </div>

        <div className="w-full sm:w-48 shrink-0">
          <div className="flex justify-between text-xs font-bold text-[#123524] mb-1.5">
            <span>Progress</span>
            <span className="tabular-nums">{percentage}%</span>
          </div>
          <div className="w-full h-2.5 bg-[#F8F5EE] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                percentage >= 60 ? 'bg-[#B5F261]' : 'bg-[#F7BA89]'
              }`}
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>
      </div>

      {!isComplete && missingFields.length > 0 && (
        <div className="pt-4 border-t border-[#123524]/10 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#123524]/65">Missing fields:</span>
          {missingFields.map((field) => (
            <button
              key={field}
              type="button"
              onClick={() => onNavigateTab && onNavigateTab('edit')}
              className="px-3 py-1 rounded-full bg-[#F8F5EE] border border-[#123524]/15 text-[#123524] hover:bg-[#C6E9D1]/60 text-xs font-semibold transition-colors cursor-pointer"
            >
              + Add {FIELD_LABELS[field] || field}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
