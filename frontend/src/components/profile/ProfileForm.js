'use client';

import React, { useState, useRef, useEffect } from 'react';
import { userService } from '../../services/user.service.js';
import { useToast } from '../../context/ToastContext.js';
import { normalizeCityDisplay } from '../../utils/city.js';
import {
  GENDER_OPTIONS,
  CONNECTION_PREFERENCE_OPTIONS,
  MAX_INTEREST_SELECTIONS,
  normalizeGenderValue,
} from '../../constants/categories.js';
import ProfilePhotoUpload from './ProfilePhotoUpload.js';
import HobbyTagSelector from './HobbyTagSelector.js';
import ConnectionPreferenceSelector from './ConnectionPreferenceSelector.js';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

function normalizeInterestList(list) {
  if (!Array.isArray(list)) return [];
  return Array.from(
    new Set(list.map((i) => String(i).trim().toLowerCase()).filter(Boolean))
  );
}

export function ProfileForm({
  initialProfile,
  onProfileUpdated,
  onCancel,
  focusField = '',
}) {
  const { showSuccess } = useToast();
  const formattedDob = initialProfile.dateOfBirth
    ? new Date(initialProfile.dateOfBirth).toISOString().split('T')[0]
    : '';

  const savingRef = useRef(false);

  const [formData, setFormData] = useState({
    fullName: initialProfile.fullName || '',
    city: initialProfile.city || '',
    locality: initialProfile.locality || '',
    gender: normalizeGenderValue(initialProfile.gender),
    connectionPreference: initialProfile.connectionPreference || 'Both',
    dateOfBirth: formattedDob,
    bio: initialProfile.bio || '',
    profilePicture: initialProfile.profilePicture || '',
    interests: normalizeInterestList(initialProfile.interests),
  });

  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [validationErrors, setValidationErrors] = useState({});

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      profilePicture: initialProfile.profilePicture || '',
    }));
  }, [initialProfile.profilePicture]);

  useEffect(() => {
    if (!focusField || typeof document === 'undefined') return;
    const targetEl = document.getElementById(`profile-field-${focusField}`);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const focusable = targetEl.querySelector(
        'input:not([type="hidden"]):not(.hidden), textarea, select, button'
      );
      if (focusable && typeof focusable.focus === 'function') {
        focusable.focus({ preventScroll: true });
      }
    }
  }, [focusField]);

  const clearFieldError = (field) => {
    if (validationErrors[field]) {
      setValidationErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setSuccessMessage('');
    setErrorMessage('');
    clearFieldError(name);
  };

  const validate = () => {
    const errors = {};
    const trimmedName = formData.fullName.trim();
    const trimmedCity = formData.city.trim();

    if (!trimmedName || trimmedName.length < 2) {
      errors.fullName = 'Full name must be at least 2 characters.';
    } else if (trimmedName.length > 100) {
      errors.fullName = 'Full name cannot exceed 100 characters.';
    }

    if (!trimmedCity || trimmedCity.length < 2) {
      errors.city = 'City must be at least 2 characters.';
    } else if (trimmedCity.length > 100) {
      errors.city = 'City cannot exceed 100 characters.';
    }

    if (formData.dateOfBirth) {
      const birthDate = new Date(formData.dateOfBirth);
      const cutoff = new Date();
      cutoff.setFullYear(cutoff.getFullYear() - 18);
      if (isNaN(birthDate.getTime())) {
        errors.dateOfBirth = 'Invalid date of birth.';
      } else if (birthDate > cutoff) {
        errors.dateOfBirth = 'Members must be at least 18 years old.';
      }
    }

    if (formData.gender) {
      const validGenders = GENDER_OPTIONS.map((g) => g.value).filter(Boolean);
      if (!validGenders.includes(formData.gender)) {
        errors.gender = 'Please choose a valid gender option.';
      }
    }

    const validPrefs = CONNECTION_PREFERENCE_OPTIONS.map((p) => p.value);
    if (!validPrefs.includes(formData.connectionPreference)) {
      errors.connectionPreference = 'Please select Friendship, Dating, or Both.';
    }

    if (formData.bio.trim().length > 500) {
      errors.bio = 'Bio cannot exceed 500 characters.';
    }

    if (formData.interests.length > MAX_INTEREST_SELECTIONS) {
      errors.interests = `Cannot select more than ${MAX_INTEREST_SELECTIONS} interests.`;
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || savingRef.current) return;

    setSuccessMessage('');
    setErrorMessage('');

    if (!validate()) {
      setErrorMessage('Please fix the highlighted fields before saving.');
      return;
    }

    savingRef.current = true;
    setSaving(true);

    try {
      const payload = {
        fullName: formData.fullName.trim(),
        city: normalizeCityDisplay(formData.city),
        locality: formData.locality.trim(),
        gender: formData.gender || null,
        connectionPreference: formData.connectionPreference || 'Both',
        bio: formData.bio.trim(),
        interests: Array.from(new Set(formData.interests)),
      };
      if (formData.dateOfBirth) {
        payload.dateOfBirth = formData.dateOfBirth;
      }

      const response = await userService.updateProfile(payload);
      if (response?.data?.profile) {
        const prevInterests = normalizeInterestList(initialProfile.interests).sort().join('|');
        const nextInterests = normalizeInterestList(payload.interests).sort().join('|');
        const interestsChanged = prevInterests !== nextInterests;
        const otherFieldsChanged =
          payload.fullName !== (initialProfile.fullName || '').trim() ||
          payload.city !== (initialProfile.city || '').trim() ||
          payload.locality !== (initialProfile.locality || '').trim() ||
          (payload.gender || '') !== normalizeGenderValue(initialProfile.gender) ||
          payload.connectionPreference !== (initialProfile.connectionPreference || 'Both') ||
          payload.bio !== (initialProfile.bio || '').trim() ||
          (payload.dateOfBirth || '') !== formattedDob;

        const toastMessage =
          interestsChanged && !otherFieldsChanged
            ? 'Hobbies updated successfully!'
            : 'Profile has been updated!';

        setSuccessMessage(toastMessage);
        showSuccess(toastMessage, { key: 'profile-save' });
        if (onProfileUpdated) {
          onProfileUpdated(response.data.profile, { source: 'form', action: 'save' });
        }
      }
    } catch (err) {
      if (err?.errors && Array.isArray(err.errors)) {
        const fieldErrors = {};
        err.errors.forEach((item) => {
          if (item?.field) fieldErrors[item.field] = item.message;
        });
        setValidationErrors((prev) => ({ ...prev, ...fieldErrors }));
      }
      const firstValidation = err?.errors?.[0]?.message;
      setErrorMessage(
        firstValidation || err?.message || 'Failed to update profile. Please try again.'
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-md">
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

      {/* Photo Upload */}
      <div id="profile-field-profilePicture">
        <ProfilePhotoUpload
          mode="immediate"
          label="Profile Photo (JPEG, PNG, or WebP up to 5 MB)"
          currentImageUrl={formData.profilePicture}
          onUploaded={(updatedProfile, uploadedUrl) => {
            setFormData((prev) => ({ ...prev, profilePicture: uploadedUrl || '' }));
            if (updatedProfile && onProfileUpdated) {
              onProfileUpdated(updatedProfile, { source: 'photo', action: 'upload' });
            }
          }}
          onRemoved={(updatedProfile) => {
            setFormData((prev) => ({ ...prev, profilePicture: '' }));
            if (updatedProfile && onProfileUpdated) {
              onProfileUpdated(updatedProfile, { source: 'photo', action: 'remove' });
            }
          }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
        <label id="profile-field-fullName" className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-charcoal-text">Full Name</span>
          <input
            type="text"
            name="fullName"
            value={formData.fullName}
            onChange={handleChange}
            required
            className={`w-full rounded border bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text focus:outline-none focus:ring-2 ${
              validationErrors.fullName
                ? 'border-light-error focus:ring-error-95'
                : 'border-light-outline focus:border-emerald-primary focus:ring-sage-secondary'
            }`}
          />
          {validationErrors.fullName && (
            <span className="text-body-sm text-light-error">{validationErrors.fullName}</span>
          )}
        </label>

        <label id="profile-field-city" className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-charcoal-text">City</span>
          <input
            type="text"
            name="city"
            placeholder="e.g., Bengaluru, Mumbai, Pune"
            value={formData.city}
            onChange={handleChange}
            required
            className={`w-full rounded border bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text focus:outline-none focus:ring-2 ${
              validationErrors.city
                ? 'border-light-error focus:ring-error-95'
                : 'border-light-outline focus:border-emerald-primary focus:ring-sage-secondary'
            }`}
          />
          {validationErrors.city && (
            <span className="text-body-sm text-light-error">{validationErrors.city}</span>
          )}
        </label>

        <label id="profile-field-locality" className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-charcoal-text">Area / Locality</span>
          <input
            type="text"
            name="locality"
            maxLength={100}
            placeholder="e.g., Bandra West, Koregaon Park, Indiranagar"
            value={formData.locality}
            onChange={handleChange}
            className="w-full rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text focus:outline-none focus:ring-2 focus:border-emerald-primary focus:ring-sage-secondary"
          />
        </label>

        <label id="profile-field-dateOfBirth" className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-charcoal-text">
            Date of Birth (18+)
          </span>
          <input
            type="date"
            name="dateOfBirth"
            value={formData.dateOfBirth}
            onChange={handleChange}
            className={`w-full rounded border bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text focus:outline-none focus:ring-2 ${
              validationErrors.dateOfBirth
                ? 'border-light-error focus:ring-error-95'
                : 'border-light-outline focus:border-emerald-primary focus:ring-sage-secondary'
            }`}
          />
          {validationErrors.dateOfBirth && (
            <span className="text-body-sm text-light-error">{validationErrors.dateOfBirth}</span>
          )}
        </label>

        <label id="profile-field-gender" className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-charcoal-text">Gender</span>
          <select
            id="profile-gender"
            name="gender"
            value={formData.gender}
            onChange={handleChange}
            className={`w-full rounded border bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text focus:outline-none focus:ring-2 ${
              validationErrors.gender
                ? 'border-light-error focus:ring-error-95'
                : 'border-light-outline focus:border-emerald-primary focus:ring-sage-secondary'
            }`}
          >
            {GENDER_OPTIONS.map((g) => (
              <option key={g.value || 'empty'} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
          {validationErrors.gender && (
            <span className="text-body-sm text-light-error">{validationErrors.gender}</span>
          )}
        </label>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="font-label text-label-md text-light-on-surface-variant">
          Email Address (Account Identifier)
        </span>
        <input
          type="email"
          value={initialProfile.email || ''}
          disabled
          className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 text-body-md text-light-on-surface-variant cursor-not-allowed"
        />
      </label>

      <ConnectionPreferenceSelector
        value={formData.connectionPreference}
        onChange={(pref) => {
          setFormData((prev) => ({ ...prev, connectionPreference: pref }));
          setSuccessMessage('');
          setErrorMessage('');
          clearFieldError('connectionPreference');
        }}
        error={validationErrors.connectionPreference}
      />

      <div id="profile-field-bio">
        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-charcoal-text">Bio</span>
            <span className="text-body-sm text-light-on-surface-variant tabular-nums">
              {formData.bio.length}/500
            </span>
          </div>
          <textarea
            id="profile-bio"
            name="bio"
            rows={3}
            maxLength={500}
            value={formData.bio}
            onChange={handleChange}
            placeholder="Tell others what sports, running pace, or hobbies you enjoy..."
            className="w-full rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
          />
          {validationErrors.bio && (
            <span className="text-body-sm text-light-error">{validationErrors.bio}</span>
          )}
        </label>
      </div>

      <div id="profile-field-interests">
        <HobbyTagSelector
          label="Interests"
          value={formData.interests}
          onChange={(nextInterests) => {
            setFormData((prev) => ({ ...prev, interests: nextInterests }));
            setSuccessMessage('');
            setErrorMessage('');
            clearFieldError('interests');
          }}
          error={validationErrors.interests}
        />
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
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
          <span>{saving ? 'Saving...' : 'Save Changes'}</span>
        </button>
      </div>
    </form>
  );
}

export default ProfileForm;
