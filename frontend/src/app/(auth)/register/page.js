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
import {
  PASSWORD_REQUIREMENTS,
  validatePassword,
  validateDateOfBirth,
} from '../../../utils/authValidation.js';
import { normalizeCityDisplay } from '../../../utils/city.js';
import { AlertCircle, CheckCircle2, Circle, Eye, EyeOff, Loader2, ShieldAlert } from 'lucide-react';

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
    setValidationErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev, [field]: '' };
      return next;
    });
  };

  const handleDateOfBirthChange = (value) => {
    setFormData((prev) => ({ ...prev, dateOfBirth: value }));

    if (!value) {
      setUnderageBlocked(false);
      const nextErrors = { ...validationErrors, dateOfBirth: '' };
      setValidationErrors(nextErrors);
      if (!Object.values(nextErrors).some(Boolean)) {
        setErrorMessage('');
      }
      return;
    }

    const dobCheck = validateDateOfBirth(value);
    setUnderageBlocked(dobCheck.isUnderage);
    const nextErrors = { ...validationErrors, dateOfBirth: dobCheck.error };
    setValidationErrors(nextErrors);
    if (!dobCheck.error && !Object.values(nextErrors).some(Boolean)) {
      setErrorMessage('');
    }
  };

  const handlePasswordChange = (value) => {
    setFormData((prev) => ({ ...prev, password: value }));
    setErrorMessage('');
    setValidationErrors((prev) => {
      if (!prev.password) return prev;
      return { ...prev, password: validatePassword(value) };
    });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'dateOfBirth') {
      handleDateOfBirthChange(value);
      return;
    }
    if (name === 'password') {
      handlePasswordChange(value);
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrorMessage('');
    clearFieldError(name);
  };

  const validate = () => {
    const errors = {};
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

    const passwordError = validatePassword(formData.password);
    if (passwordError) {
      errors.password = passwordError;
    }

    const dobCheck = validateDateOfBirth(formData.dateOfBirth);
    if (dobCheck.error) {
      errors.dateOfBirth = dobCheck.error;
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

    setUnderageBlocked(dobCheck.isUnderage);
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
        city: normalizeCityDisplay(formData.city),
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
        let backendUnderage = false;
        err.errors.forEach((item) => {
          if (item?.field) {
            fieldErrors[item.field] = item.message;
            if (item.field === 'dateOfBirth' && /18|age/i.test(item.message || '')) {
              backendUnderage = true;
            }
          }
        });
        if (backendUnderage) setUnderageBlocked(true);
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
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F5EE] px-4 sm:px-6 py-8 sm:py-12">
      <div className="max-w-xl mx-auto space-y-6">
        <BackButton fallbackHref="/" label="Back to Home" />

        <div className="bg-white rounded-[32px] border border-[#123524]/12 p-7 sm:p-10 space-y-6 shadow-sm">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-block px-3 py-1 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold">
                18+ Verified Community
              </span>
              <VibeMeetLogo size="sm" />
            </div>
            <h1 className="font-display text-3xl font-extrabold text-[#123524]">
              Create your account
            </h1>
            <p className="text-sm text-[#123524]/70">
              Start with an activity you enjoy and connect with real people in person.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 px-4 py-3.5 rounded-2xl bg-[#FEE2E2] text-[#991B1B] text-sm font-medium"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {underageBlocked && (
            <div
              role="alert"
              className="bg-[#FEE2E2] rounded-2xl p-4 flex items-start gap-3 text-[#991B1B]"
            >
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-bold">18+ Age Requirement</h2>
                <p className="text-xs mt-0.5">
                  VibeMeet is strictly for adults 18 and older. Confirm your date of birth or return
                  to the homepage.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#123524]">Full Name *</span>
                <input
                  id="reg-name"
                  name="fullName"
                  type="text"
                  required
                  placeholder="e.g., Priya Nair"
                  value={formData.fullName}
                  onChange={handleChange}
                  className={`w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 ${
                    validationErrors.fullName
                      ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                      : 'border-[#123524]/15 focus:ring-[#123524]'
                  }`}
                />
                {validationErrors.fullName && (
                  <span role="alert" className="text-xs font-medium text-[#BA1A1A]">
                    {validationErrors.fullName}
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#123524]">City *</span>
                <input
                  id="reg-city"
                  name="city"
                  type="text"
                  required
                  placeholder="e.g., Bengaluru, Mumbai, Pune"
                  value={formData.city}
                  onChange={handleChange}
                  className={`w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 ${
                    validationErrors.city
                      ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                      : 'border-[#123524]/15 focus:ring-[#123524]'
                  }`}
                />
                {validationErrors.city && (
                  <span role="alert" className="text-xs font-medium text-[#BA1A1A]">
                    {validationErrors.city}
                  </span>
                )}
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">
                Area or Locality (Optional)
              </span>
              <input
                id="reg-locality"
                name="locality"
                type="text"
                maxLength={100}
                placeholder="e.g., Bandra West, Koregaon Park, Indiranagar"
                value={formData.locality}
                onChange={handleChange}
                className="w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#123524]">Email Address *</span>
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  className={`w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 ${
                    validationErrors.email
                      ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                      : 'border-[#123524]/15 focus:ring-[#123524]'
                  }`}
                />
                {validationErrors.email && (
                  <span role="alert" className="text-xs font-medium text-[#BA1A1A]">
                    {validationErrors.email}
                  </span>
                )}
              </label>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-password" className="text-xs font-semibold text-[#123524]">
                  Password *
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    placeholder="Min 8 characters"
                    value={formData.password}
                    onChange={handleChange}
                    aria-describedby="reg-password-rules"
                    className={`w-full px-4 py-3 pr-10 rounded-2xl bg-[#F8F5EE] border text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 ${
                      validationErrors.password
                        ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                        : 'border-[#123524]/15 focus:ring-[#123524]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#123524]/55 hover:text-[#123524] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {validationErrors.password && (
                  <span role="alert" className="text-xs font-medium text-[#BA1A1A]">
                    {validationErrors.password}
                  </span>
                )}
                <div
                  id="reg-password-rules"
                  className="rounded-xl bg-[#F8F5EE] border border-[#123524]/10 px-3 py-2 space-y-1"
                >
                  <p className="text-[11px] font-semibold text-[#123524]/75">
                    Password must include:
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-2.5 gap-y-1">
                    {PASSWORD_REQUIREMENTS.map((rule) => {
                      const hasInput = formData.password.length > 0;
                      const met = hasInput && rule.test(formData.password);
                      return (
                        <li
                          key={rule.id}
                          className={`flex items-center gap-1.5 text-[11px] font-medium ${
                            met
                              ? 'text-[#123524]'
                              : hasInput && validationErrors.password
                              ? 'text-[#BA1A1A]'
                              : 'text-[#123524]/65'
                          }`}
                        >
                          {met ? (
                            <CheckCircle2
                              className="w-3.5 h-3.5 text-[#123524] shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <Circle className="w-3 h-3 opacity-55 shrink-0" aria-hidden="true" />
                          )}
                          <span>{rule.label}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#123524]">
                  Date of Birth * (18+)
                </span>
                <input
                  id="reg-dob"
                  name="dateOfBirth"
                  type="date"
                  required
                  value={formData.dateOfBirth}
                  onChange={handleChange}
                  onBlur={(e) => {
                    if (e.target.value) handleDateOfBirthChange(e.target.value);
                  }}
                  className={`w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border text-sm text-[#123524] focus:outline-none focus:ring-2 ${
                    validationErrors.dateOfBirth
                      ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                      : 'border-[#123524]/15 focus:ring-[#123524]'
                  }`}
                />
                {validationErrors.dateOfBirth && (
                  <span role="alert" className="text-xs font-medium text-[#BA1A1A]">
                    {validationErrors.dateOfBirth}
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#123524]">Gender</span>
                <select
                  id="register-gender"
                  name="gender"
                  value={formData.gender}
                  onChange={handleChange}
                  className={`w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border text-sm text-[#123524] focus:outline-none focus:ring-2 ${
                    validationErrors.gender
                      ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                      : 'border-[#123524]/15 focus:ring-[#123524]'
                  }`}
                >
                  {GENDER_OPTIONS.map((opt) => (
                    <option key={opt.value || 'empty'} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {validationErrors.gender && (
                  <span role="alert" className="text-xs font-medium text-[#BA1A1A]">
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
                <span className="text-xs font-semibold text-[#123524]">Bio (Optional)</span>
                <span className="text-xs text-[#123524]/55 tabular-nums">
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
                className="w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
              {validationErrors.bio && (
                <span role="alert" className="text-xs font-medium text-[#BA1A1A]">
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
              <span role="alert" className="text-xs font-medium text-[#BA1A1A]">
                {validationErrors.profilePicture}
              </span>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3.5 px-6 rounded-full bg-[#B5F261] text-[#123524] font-bold text-sm hover:bg-[#C6F67F] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{loading ? 'Creating Your Account...' : 'Create Free Account'}</span>
            </button>
          </form>

          <p className="text-center text-xs sm:text-sm text-[#123524]/70 pt-4 border-t border-[#123524]/10">
            Already have an account?{' '}
            <Link
              href="/login"
              className="font-bold text-[#123524] underline underline-offset-4"
            >
              Log In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
