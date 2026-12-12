'use client';

import React from 'react';
import { CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';

const FIELD_LABELS = {
  fullName: 'Full Name',
  email: 'Email Address',
  city: 'Home City',
  dateOfBirth: 'Date of Birth',
  gender: 'Gender',
  connectionPreference: 'Connection Preference',
  bio: 'Bio / About You',
  interests: 'Hobbies & Interests',
  profilePicture: 'Profile Picture',
};

export default function ProfileCompletionCard({ completion, onNavigateTab }) {
  if (!completion) return null;

  const { percentage = 0, isComplete = false, missingFields = [] } = completion;

  return (
    <div className="bg-light-surface-container border border-light-outline-variant rounded-xl p-5 sm:p-6 shadow-sm">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="p-1.5 rounded-md bg-sage-secondary text-deep-emerald">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </span>
            <h3 className="font-title text-title-md text-charcoal-text">
              Profile Strength: {percentage}%
            </h3>
            {isComplete ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm bg-primary-95 text-deep-emerald">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Complete
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm bg-tertiary-95 text-tertiary-20">
                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                Action Recommended
              </span>
            )}
          </div>

          <p className="font-body text-body-sm text-light-on-surface-variant">
            {isComplete
              ? 'Your profile is completely filled out! Attendees and matches can see full details based on your privacy settings.'
              : 'Complete your bio, picture, and interests to improve mutual match suggestions and mixer connection rates.'}
          </p>
        </div>

        <div className="w-full sm:w-48 shrink-0">
          <div className="flex justify-between font-label text-label-sm text-charcoal-text mb-1.5">
            <span>Progress</span>
            <span className="tabular-nums">{percentage}%</span>
          </div>
          <div className="w-full h-2.5 bg-sage-secondary rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                percentage === 100
                  ? 'bg-emerald-primary'
                  : percentage >= 60
                  ? 'bg-light-primary'
                  : 'bg-warm-amber'
              }`}
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>
      </div>

      {!isComplete && missingFields.length > 0 && (
        <div className="mt-4 pt-4 border-t border-light-outline-variant flex flex-wrap items-center gap-2">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Missing fields:
          </span>
          {missingFields.map((field) => (
            <button
              key={field}
              type="button"
              onClick={() => onNavigateTab && onNavigateTab('edit')}
              className="px-2.5 py-1 rounded-md bg-sage-secondary border border-light-outline-variant text-deep-emerald hover:border-emerald-primary font-label text-label-sm transition-colors cursor-pointer"
            >
              + Add {FIELD_LABELS[field] || field}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
