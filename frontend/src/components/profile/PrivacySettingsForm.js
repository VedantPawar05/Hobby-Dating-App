'use client';

import React, { useState, useEffect } from 'react';
import { userService } from '../../services/user.service.js';
import { useToast } from '../../context/ToastContext.js';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

const VISIBILITY_OPTIONS = [
  {
    value: 'public',
    label: 'Public',
    description: 'Visible to all visitors',
  },
  {
    value: 'members_only',
    label: 'Members Only',
    description: 'Signed-in attendees',
  },
  {
    value: 'matches_only',
    label: 'Matches Only',
    description: 'Mutual matches only',
  },
];

export default function PrivacySettingsForm({
  initialPrivacy = {},
  onPrivacyUpdated,
  onCancel,
}) {
  const { showSuccess } = useToast();
  const [privacy, setPrivacy] = useState({
    profileVisibility: initialPrivacy?.profileVisibility || 'public',
    showCity: initialPrivacy?.showCity !== false,
    showInterests: initialPrivacy?.showInterests !== false,
    allowDiscovery: initialPrivacy?.allowDiscovery !== false,
  });

  useEffect(() => {
    setPrivacy({
      profileVisibility: initialPrivacy?.profileVisibility || 'public',
      showCity: initialPrivacy?.showCity !== false,
      showInterests: initialPrivacy?.showInterests !== false,
      allowDiscovery: initialPrivacy?.allowDiscovery !== false,
    });
  }, [initialPrivacy]);

  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const handleVisibilityChange = (visibility) => {
    setPrivacy((prev) => ({ ...prev, profileVisibility: visibility }));
    setSuccessMessage('');
    setErrorMessage('');
  };

  const handleToggle = (key) => {
    setPrivacy((prev) => ({ ...prev, [key]: !prev[key] }));
    setSuccessMessage('');
    setErrorMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setSuccessMessage('');
    setErrorMessage('');

    try {
      const response = await userService.updateProfile({
        privacy: {
          profileVisibility: privacy.profileVisibility,
          showCity: privacy.showCity,
          showInterests: privacy.showInterests,
          allowDiscovery: privacy.allowDiscovery,
        },
      });

      if (response?.data?.profile) {
        setSuccessMessage('Changes saved successfully!');
        showSuccess('Changes saved successfully!', { key: 'privacy-save' });
        if (onPrivacyUpdated) {
          onPrivacyUpdated(response.data.profile, { source: 'privacy', action: 'save' });
        }
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update privacy settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-lg">
      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-3 px-4 py-3 rounded-md bg-primary-95 border border-emerald-primary text-deep-emerald"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="text-body-md">{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-3 px-4 py-3 rounded-md bg-light-error-container border border-light-error text-light-on-error-container"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="text-body-md">{errorMessage}</span>
        </div>
      )}

      <div>
        <h2 className="font-headline text-headline-sm sm:text-headline-md text-charcoal-text">
          Privacy Settings
        </h2>
        <p className="text-body-sm sm:text-body-md text-light-on-surface-variant mt-1">
          Control who can see your profile, city, and interests across VibeMeet. Email and password
          are never shared publicly.
        </p>
      </div>

      {/* Profile Visibility */}
      <div className="flex flex-col gap-2.5">
        <span className="font-label text-label-md text-charcoal-text">Profile Visibility</span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
          {VISIBILITY_OPTIONS.map((opt) => {
            const active = privacy.profileVisibility === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleVisibilityChange(opt.value)}
                aria-pressed={active}
                className={`text-left rounded-lg p-3.5 sm:p-4 flex flex-col gap-1 transition-colors cursor-pointer ${
                  active
                    ? 'border-2 border-emerald-primary bg-sage-secondary'
                    : 'border border-light-outline-variant bg-light-surface-container hover:border-emerald-primary/60'
                }`}
              >
                <span
                  className={`font-title text-title-md ${
                    active ? 'text-deep-emerald' : 'text-charcoal-text'
                  }`}
                >
                  {opt.label}
                </span>
                <span
                  className={`text-body-sm ${
                    active ? 'text-deep-emerald' : 'text-light-on-surface-variant'
                  }`}
                >
                  {opt.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Toggles matching PrivacySettingsDesktop & Mobile */}
      <div className="flex flex-col divide-y divide-light-outline-variant border border-light-outline-variant rounded-lg">
        <label className="flex items-center justify-between gap-4 p-3.5 sm:p-4 cursor-pointer">
          <div>
            <p className="font-title text-title-md text-charcoal-text">Show City</p>
            <p className="text-body-sm text-light-on-surface-variant">
              Display your home city on attendee and match cards
            </p>
          </div>
          <input
            type="checkbox"
            checked={privacy.showCity}
            onChange={() => handleToggle('showCity')}
            className="w-5 h-5 rounded accent-light-primary text-light-primary focus:ring-emerald-primary shrink-0 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-4 p-3.5 sm:p-4 cursor-pointer">
          <div>
            <p className="font-title text-title-md text-charcoal-text">Show Interests</p>
            <p className="text-body-sm text-light-on-surface-variant">
              Display your selected hobby tags in the 24-hour mixer
            </p>
          </div>
          <input
            type="checkbox"
            checked={privacy.showInterests}
            onChange={() => handleToggle('showInterests')}
            className="w-5 h-5 rounded accent-light-primary text-light-primary focus:ring-emerald-primary shrink-0 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-4 p-3.5 sm:p-4 cursor-pointer">
          <div>
            <p className="font-title text-title-md text-charcoal-text">Allow Discovery</p>
            <p className="text-body-sm text-light-on-surface-variant">
              Appear in the 24-hour post-event mixer after QR check-in
            </p>
          </div>
          <input
            type="checkbox"
            checked={privacy.allowDiscovery}
            onChange={() => handleToggle('allowDiscovery')}
            className="w-5 h-5 rounded accent-light-primary text-light-primary focus:ring-emerald-primary shrink-0 cursor-pointer"
          />
        </label>
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
        {onCancel && (
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="w-full sm:w-auto inline-flex items-center justify-center px-5 py-2.5 rounded-full border border-[#123524]/20 text-[#123524] hover:bg-[#123524]/5 font-label text-label-lg transition-colors disabled:opacity-60 cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors disabled:opacity-60 cursor-pointer"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          <span>{saving ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </div>
    </form>
  );
}
