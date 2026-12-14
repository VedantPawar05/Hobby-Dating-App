'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext.js';
import BackButton from '../../../components/common/BackButton.js';
import VibeMeetLogo from '../../../components/common/VibeMeetLogo.js';
import ProfilePhotoUpload, {
  validateSelectedImage,
} from '../../../components/profile/ProfilePhotoUpload.js';
import HobbyTagSelector from '../../../components/profile/HobbyTagSelector.js';
import ConnectionPreferenceSelector from '../../../components/profile/ConnectionPreferenceSelector.js';
import { userService } from '../../../services/user.service.js';
import {
  GENDER_OPTIONS,
  CONNECTION_PREFERENCE_OPTIONS,
  MAX_INTEREST_SELECTIONS,
} from '../../../constants/categories.js';
import { AlertCircle, Eye, EyeOff, Loader2, ShieldAlert } from 'lucide-react';

export default function RegisterPage() {
  const { register, updateUser, isAuthenticated } = useAuth();
  const router = useRouter();
  const submittingRef = useRef(false);

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    dateOfBirth: '',
    city: '',
    locality: '',
    gender: '',
    connectionPreference: 'Both',
    bio: '',
    interests: [],
  });

  const [showPassword, setShowPassword] = useState(false);
  const [selectedPhotoFile, setSelectedPhotoFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [validationErrors, setValidationErrors] = useState({});
  const [underageBlocked, setUnderageBlocked] = useState(false);

  useEffect(() => {
    if (isAuthenticated && !submittingRef.current) {
      router.replace('/events');
    }
  }, [isAuthenticated, router]);

  const clearFieldError = (field) => {
    if (field === 'dateOfBirth') setUnderageBlocked(false);
    if (validationErrors[field]) {
      setValidationErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrorMessage('');
    clearFieldError(name);
  };

  const validate = () => {
    const errors = {};
    let isUnderage = false;
    const trimmedName = formData.fullName.trim();
    const trimmedCity = formData.city.trim();
    const trimmedEmail = formData.email.trim().toLowerCase();

    if (!trimmedName || trimmedName.length < 2) {
      errors.fullName = 'Full name must be at least 2 characters.';
    } else if (trimmedName.length > 100) {
      errors.fullName = 'Full name cannot exceed 100 characters.';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
      errors.email = 'Please provide a valid email address.';
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;
    if (!formData.password || formData.password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    } else if (formData.password.length > 128) {
      errors.password = 'Password cannot exceed 128 characters.';
    } else if (!passwordRegex.test(formData.password)) {
      errors.password =
        'Password must contain at least one uppercase letter, one lowercase letter, and one number.';
    }

    if (!formData.dateOfBirth) {
      errors.dateOfBirth = 'Date of birth is required.';
    } else {
      const birthDate = new Date(formData.dateOfBirth);
      const cutoff = new Date();
      cutoff.setFullYear(cutoff.getFullYear() - 18);
      if (isNaN(birthDate.getTime())) {
        errors.dateOfBirth = 'Invalid date format.';
      } else if (birthDate > cutoff) {
        errors.dateOfBirth = 'You must be at least 18 years old.';
        isUnderage = true;
      }
    }

    if (!trimmedCity || trimmedCity.length < 2) {
      errors.city = 'City must be at least 2 characters.';
    } else if (trimmedCity.length > 100) {
      errors.city = 'City cannot exceed 100 characters.';
    }

    if (formData.gender) {
      const validGenders = GENDER_OPTIONS.map((g) => g.value).filter(Boolean);
      if (!validGenders.includes(formData.gender)) {
        errors.gender = 'Please choose a valid gender option.';
      }
    }

    const validPrefs = CONNECTION_PREFERENCE_OPTIONS.map((p) => p.value);
    if (!validPrefs.includes(formData.connectionPreference)) {
      errors.connectionPreference = 'Please choose Friendship, Dating, or Both.';
    }

    if (formData.bio.trim().length > 500) {
      errors.bio = 'Bio cannot exceed 500 characters.';
    }

    if (formData.interests.length > MAX_INTEREST_SELECTIONS) {
      errors.interests = `Cannot select more than ${MAX_INTEREST_SELECTIONS} interests.`;
    }

    if (selectedPhotoFile) {
      const photoErr = validateSelectedImage(selectedPhotoFile);
      if (photoErr) {
        errors.profilePicture = photoErr;
      }
    }

    setUnderageBlocked(isUnderage);
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || submittingRef.current) return;

    setErrorMessage('');
    if (!validate()) {
      setErrorMessage('Please review the highlighted fields below before continuing.');
      return;
    }

    submittingRef.current = true;
    setLoading(true);

    try {
      const payload = {
        fullName: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        dateOfBirth: formData.dateOfBirth,
        city: formData.city.trim(),
        locality: formData.locality.trim(),
        gender: formData.gender || null,
        connectionPreference: formData.connectionPreference || 'Both',
        bio: formData.bio.trim(),
        interests: Array.from(new Set(formData.interests)),
      };

      await register(payload);

      if (selectedPhotoFile) {
        try {
          const uploadRes = await userService.uploadProfilePhoto(selectedPhotoFile);
          if (uploadRes?.data?.profile) {
            updateUser(uploadRes.data.profile);
          }
        } catch {
          router.replace('/onboarding?photoUploadPending=1');
          return;
        }
      }

      router.replace('/onboarding');
    } catch (err) {
      if (err?.errors && Array.isArray(err.errors)) {
        const fieldErrors = {};
        err.errors.forEach((item) => {
          if (item?.field) {
            fieldErrors[item.field] = item.message;
          }
        });
        setValidationErrors((prev) => ({ ...prev, ...fieldErrors }));
        setErrorMessage('Please review the highlighted fields below before continuing.');
      } else {
        setErrorMessage(
          err?.message || 'Registration failed. Please check your inputs and try again.'
        );
      }
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col py-gutter-md sm:py-gutter-lg px-gutter-md sm:px-gutter-lg bg-light-surface">
      <div className="max-w-5xl w-full mx-auto mb-3 sm:mb-gutter-md">
        <BackButton fallbackHref="/" label="Back to Home" />
      </div>

      <div className="w-full max-w-xl mx-auto pb-8">
        <div className="bg-light-surface-container border border-light-outline-variant rounded-xl p-5 sm:p-gutter-xl shadow-sm flex flex-col gap-5 sm:gap-gutter-lg">
          {/* Header matching RegistrationDesktop & RegistrationMobile */}
          <div className="sm:text-center flex flex-col sm:items-center gap-1.5 sm:gap-2">
            <div className="hidden sm:block">
              <VibeMeetLogo size="lg" />
            </div>
            <h1 className="font-headline text-headline-md text-charcoal-text">
              <span className="sm:hidden">Create Account</span>
              <span className="hidden sm:inline">Create Your VibeMeet Account</span>
            </h1>
            <p className="font-body text-body-sm sm:text-body-md text-light-on-surface-variant">
              <span className="sm:hidden">Must be 18+ to join VibeMeet.</span>
              <span className="hidden sm:inline">
                Join local hobby meetups and connect with real people in person.
              </span>
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 px-4 py-3 rounded-md bg-light-error-container border border-light-error text-light-on-error-container"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span className="font-body text-body-sm">{errorMessage}</span>
            </div>
          )}

          {underageBlocked && (
            <div
              role="alert"
              className="bg-light-surface-container border border-light-error rounded-xl p-4 flex items-start gap-3"
            >
              <ShieldAlert className="w-5 h-5 text-light-error shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="font-title text-title-md text-charcoal-text">18+ Age Requirement</h2>
                <p className="text-body-sm text-light-on-surface-variant mt-0.5">
                  VibeMeet is strictly for adults 18 and older. Confirm your date of birth or return
                  to the homepage.
                </p>
                <Link
                  href="/"
                  className="inline-block mt-2 font-label text-label-md text-light-primary underline"
                >
                  Return to Homepage
                </Link>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 sm:gap-gutter-md">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-charcoal-text">Full Name *</span>
                <input
                  id="reg-name"
                  name="fullName"
                  type="text"
                  required
                  placeholder="Maya Lin"
                  value={formData.fullName}
                  onChange={handleChange}
                  className={`w-full rounded border bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:ring-2 focus:outline-none ${
                    validationErrors.fullName
                      ? 'border-2 border-light-error focus:ring-error-95'
                      : 'border-light-outline focus:border-emerald-primary focus:ring-sage-secondary'
                  }`}
                />
                {validationErrors.fullName && (
                  <span role="alert" className="text-body-sm text-light-error">
                    {validationErrors.fullName}
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-charcoal-text">City *</span>
                <input
                  id="reg-city"
                  name="city"
                  type="text"
                  required
                  placeholder="Mumbai"
                  value={formData.city}
                  onChange={handleChange}
                  className={`w-full rounded border bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:ring-2 focus:outline-none ${
                    validationErrors.city
                      ? 'border-2 border-light-error focus:ring-error-95'
                      : 'border-light-outline focus:border-emerald-primary focus:ring-sage-secondary'
                  }`}
                />
                {validationErrors.city && (
                  <span role="alert" className="text-body-sm text-light-error">
                    {validationErrors.city}
                  </span>
                )}
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">
                Area or Locality (Optional)
              </span>
              <input
                id="reg-locality"
                name="locality"
                type="text"
                maxLength={100}
                placeholder="e.g. Bandra West, Indiranagar"
                value={formData.locality}
                onChange={handleChange}
                className="w-full rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-charcoal-text">Email *</span>
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  className={`w-full rounded border bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:ring-2 focus:outline-none ${
                    validationErrors.email
                      ? 'border-2 border-light-error focus:ring-error-95'
                      : 'border-light-outline focus:border-emerald-primary focus:ring-sage-secondary'
                  }`}
                />
                {validationErrors.email && (
                  <span role="alert" className="text-body-sm text-light-error">
                    {validationErrors.email}
                  </span>
                )}
              </label>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="reg-password"
                  className="font-label text-label-md text-charcoal-text"
                >
                  Password *
                </label>
                <div className="relative flex items-center">
                  <input
                    id="reg-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    placeholder="Min 8 characters"
                    value={formData.password}
                    onChange={handleChange}
                    className={`w-full rounded border bg-light-surface-container pl-3.5 pr-10 py-2.5 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:ring-2 focus:outline-none ${
                      validationErrors.password
                        ? 'border-2 border-light-error focus:ring-error-95'
                        : 'border-light-outline focus:border-emerald-primary focus:ring-sage-secondary'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 p-1 text-light-on-surface-variant hover:text-charcoal-text"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {validationErrors.password ? (
                  <span role="alert" className="text-body-sm text-light-error">
                    {validationErrors.password}
                  </span>
                ) : (
                  <span className="text-body-sm text-light-on-surface-variant">
                    8+ chars, uppercase, lowercase &amp; digit
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-charcoal-text">
                  Date of Birth * (18+)
                </span>
                <input
                  id="reg-dob"
                  name="dateOfBirth"
                  type="date"
                  required
                  value={formData.dateOfBirth}
                  onChange={handleChange}
                  className={`w-full rounded border bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text focus:ring-2 focus:outline-none ${
                    validationErrors.dateOfBirth
                      ? 'border-2 border-light-error focus:ring-error-95'
                      : 'border-light-outline focus:border-emerald-primary focus:ring-sage-secondary'
                  }`}
                />
                {validationErrors.dateOfBirth && (
                  <span role="alert" className="text-body-sm text-light-error">
                    {validationErrors.dateOfBirth}
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-charcoal-text">Gender</span>
                <select
                  id="register-gender"
                  name="gender"
                  value={formData.gender}
                  onChange={handleChange}
                  className={`w-full rounded border bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text focus:ring-2 focus:outline-none ${
                    validationErrors.gender
                      ? 'border-2 border-light-error focus:ring-error-95'
                      : 'border-light-outline focus:border-emerald-primary focus:ring-sage-secondary'
                  }`}
                >
                  {GENDER_OPTIONS.map((opt) => (
                    <option key={opt.value || 'empty'} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {validationErrors.gender && (
                  <span role="alert" className="text-body-sm text-light-error">
                    {validationErrors.gender}
                  </span>
                )}
              </label>
            </div>

            <ConnectionPreferenceSelector
              value={formData.connectionPreference}
              onChange={(pref) => {
                setFormData((prev) => ({ ...prev, connectionPreference: pref }));
                clearFieldError('connectionPreference');
              }}
              error={validationErrors.connectionPreference}
            />

            <HobbyTagSelector
              value={formData.interests}
              onChange={(nextInterests) => {
                setFormData((prev) => ({ ...prev, interests: nextInterests }));
                clearFieldError('interests');
              }}
              error={validationErrors.interests}
            />

            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-charcoal-text">Bio (Optional)</span>
                <span className="text-body-sm text-light-on-surface-variant tabular-nums">
                  {formData.bio.length}/500
                </span>
              </div>
              <textarea
                id="reg-bio"
                name="bio"
                rows={3}
                maxLength={500}
                value={formData.bio}
                onChange={handleChange}
                placeholder="Share what hobbies you enjoy on weekends..."
                className="w-full rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
              {validationErrors.bio && (
                <span role="alert" className="text-body-sm text-light-error">
                  {validationErrors.bio}
                </span>
              )}
            </label>

            <ProfilePhotoUpload
              mode="deferred"
              label="Profile Photo (Optional, JPEG/PNG/WebP up to 5 MB)"
              onFileSelected={(file) => {
                setSelectedPhotoFile(file);
                clearFieldError('profilePicture');
              }}
            />
            {validationErrors.profilePicture && (
              <span role="alert" className="text-body-sm text-light-error">
                {validationErrors.profilePicture}
              </span>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors disabled:opacity-75 disabled:cursor-not-allowed"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{loading ? 'Creating Your Account...' : 'Create My Account'}</span>
            </button>
          </form>

          <p className="text-center font-body text-body-sm sm:text-body-md text-light-on-surface-variant pt-2 border-t border-light-outline-variant">
            Already have an account?
            <Link href="/login" className="text-light-primary font-semibold hover:underline ml-1">
              Sign In
            </Link>
          </p>
        </div>

        <div className="text-center py-4">
          <Link
            href="/safety"
            className="text-body-sm text-light-on-surface-variant hover:text-charcoal-text transition-colors"
          >
            Community Safety Guidelines
          </Link>
        </div>
      </div>
    </div>
  );
}
