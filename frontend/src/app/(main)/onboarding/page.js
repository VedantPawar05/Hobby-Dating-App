'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  MapPin,
  Sparkles,
  HeartHandshake,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import ProtectedRoute from '../../../components/auth/ProtectedRoute.js';
import { useAuth } from '../../../context/AuthContext.js';
import { useToast } from '../../../context/ToastContext.js';
import { userService } from '../../../services/user.service.js';
import { normalizeCityDisplay } from '../../../utils/city.js';
import BackButton from '../../../components/common/BackButton.js';
import Button from '../../../components/common/Button.js';
import LoadingState from '../../../components/common/LoadingState.js';
import HobbyTagSelector from '../../../components/profile/HobbyTagSelector.js';
import ConnectionPreferenceSelector from '../../../components/profile/ConnectionPreferenceSelector.js';

const STEPS = [
  { id: 1, title: 'Your Neighborhood', icon: MapPin },
  { id: 2, title: 'Favorite Hobbies', icon: Sparkles },
  { id: 3, title: 'Preferences & Vibe', icon: HeartHandshake },
];

function OnboardingContent() {
  const { user, updateUser, refreshProfileCompletion } = useAuth();
  const { showSuccess } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawRedirectParam = searchParams.get('redirect');
  const redirectTo = rawRedirectParam || '/events';
  const photoUploadPending = searchParams.get('photoUploadPending') === '1';
  const isAlreadyComplete = user?.onboardingCompleted !== false;

  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    city: '',
    locality: '',
    interests: [],
    connectionPreference: 'Both',
    bio: '',
  });
  const [initialized, setInitialized] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!user || initialized) return;
    const initialInterests = Array.isArray(user.interests) ? user.interests : [];
    const initialCity = user.city || '';
    setFormData({
      city: initialCity,
      locality: user.locality || '',
      interests: initialInterests,
      connectionPreference: user.connectionPreference || 'Both',
      bio: user.bio || '',
    });

    if (!initialCity || initialCity.trim().length < 2) {
      setStep(1);
    } else if (initialInterests.length === 0) {
      setStep(2);
    } else {
      setStep(3);
    }
    setInitialized(true);
  }, [user, initialized]);

  const persistProgress = async (markComplete = false) => {
    setError('');
    setSuccess('');

    const trimmedCity = normalizeCityDisplay(formData.city);
    const trimmedLocality = formData.locality.trim();
    const cleanedInterests = Array.from(new Set(formData.interests || []));

    if (step === 1 || markComplete) {
      if (trimmedCity.length < 2) {
        setError('Please enter your city (at least 2 characters) to continue.');
        setStep(1);
        return null;
      }
    }

    if (step === 2 || markComplete) {
      if (cleanedInterests.length === 0) {
        setError('Pick at least one hobby or activity so we can personalize your meetups.');
        setStep(2);
        return null;
      }
    }

    const payload = {
      city: trimmedCity,
      locality: trimmedLocality,
      interests: cleanedInterests,
      connectionPreference: formData.connectionPreference || 'Both',
      bio: formData.bio.trim(),
      ...(markComplete ? { onboardingCompleted: true } : {}),
    };

    setSaving(true);
    try {
      const res = await userService.updateProfile(payload);
      const updatedProfile = res?.data?.profile;
      if (updatedProfile) {
        updateUser(updatedProfile);
        await refreshProfileCompletion();
      }
      return updatedProfile || true;
    } catch (err) {
      const firstValidation = err?.errors?.[0]?.message;
      setError(firstValidation || err?.message || 'Unable to save onboarding details.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleNextStep = async () => {
    const saved = await persistProgress(false);
    if (saved) {
      showSuccess(
        step === 2 ? 'Hobbies updated successfully!' : 'Changes saved successfully!',
        { key: 'onboarding-save' }
      );
      setStep((prev) => Math.min(3, prev + 1));
    }
  };

  const handleCompleteOnboarding = async (e) => {
    e.preventDefault();
    const saved = await persistProgress(true);
    if (saved) {
      showSuccess('Profile has been updated!', { key: 'onboarding-save' });
      const hasExplicitRedirect =
        rawRedirectParam && rawRedirectParam.startsWith('/') && !rawRedirectParam.startsWith('//');
      const safeTarget = hasExplicitRedirect
        ? rawRedirectParam
        : isAlreadyComplete
        ? '/profile'
        : redirectTo.startsWith('/') && !redirectTo.startsWith('//')
        ? redirectTo
        : '/events';
      setSuccess(
        safeTarget === '/profile'
          ? 'Your preferences are saved! Returning to your Profile overview...'
          : 'Your VibeMeet profile is ready! Redirecting you to activities...'
      );
      router.replace(safeTarget);
    }
  };

  const completedCount =
    (formData.city.trim().length >= 2 ? 1 : 0) +
    (formData.interests.length > 0 ? 1 : 0) +
    (formData.connectionPreference ? 1 : 0);

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton fallbackHref="/events" label="Back" />
        {isAlreadyComplete && (
          <Link
            href="/events"
            className="text-xs font-bold text-[#123524] underline underline-offset-4"
          >
            Back to Explore Events
          </Link>
        )}
      </div>

      <section className="bg-white border border-[#123524]/12 rounded-[32px] p-7 sm:p-10 shadow-sm space-y-6">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isAlreadyComplete ? 'Update Preferences' : 'Welcome to VibeMeet'}</span>
          </div>
          <h1 className="font-display text-3xl font-extrabold text-[#123524]">
            {isAlreadyComplete ? 'Fine-tune your meetup preferences' : 'Personalize your vibe'}
          </h1>
          <p className="text-sm text-[#123524]/75 leading-relaxed">
            Tell us where you hang out and what activities you love so you see relevant local
            gatherings. Your progress saves automatically at every step.
          </p>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-3 gap-2.5">
          {STEPS.map((item) => {
            const Icon = item.icon;
            const isActive = step === item.id;
            const isDone = step > item.id || isAlreadyComplete;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id <= step || isAlreadyComplete) {
                    setStep(item.id);
                    setError('');
                  }
                }}
                className={`rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#123524] text-[#F8F5EE] border-[#123524]'
                    : isDone
                    ? 'bg-[#C6E9D1]/60 text-[#123524] border-[#123524]/15'
                    : 'bg-[#F8F5EE] text-[#123524]/60 border-[#123524]/10'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-[11px] font-bold tabular-nums">
                    {item.id}/{STEPS.length}
                  </span>
                </div>
                <p className="font-display text-xs font-bold mt-2 truncate">{item.title}</p>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#123524]/65">
          Onboarding progress: <span className="font-bold tabular-nums">{completedCount}/3</span>{' '}
          essentials set
          {!user?.isEmailVerified && (
            <>
              {' '}
              · Remember to verify your email via the link sent to{' '}
              <span className="font-semibold text-[#123524]">{user?.email}</span>.
            </>
          )}
        </p>

        {photoUploadPending && (
          <div className="p-4 rounded-2xl bg-[#FDE69A] text-[#123524] text-xs font-medium">
            Account created! Photo upload can be completed anytime in{' '}
            <Link href="/profile" className="font-bold underline">
              Profile Settings
            </Link>
            .
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-4 rounded-2xl bg-[#FEE2E2] text-[#991B1B] text-sm font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-start gap-2.5 p-4 rounded-2xl bg-[#C6E9D1] text-[#123524] text-sm font-medium"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleCompleteOnboarding} className="space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#123524]">City *</span>
                <input
                  type="text"
                  name="city"
                  required
                  value={formData.city}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, city: e.target.value }));
                    setError('');
                  }}
                  placeholder="e.g., Bengaluru, Mumbai, Pune"
                  className="w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#123524]">
                  Area or Locality (Optional)
                </span>
                <input
                  type="text"
                  name="locality"
                  maxLength={100}
                  value={formData.locality}
                  onChange={(e) => setFormData((prev) => ({ ...prev, locality: e.target.value }))}
                  placeholder="e.g., Indiranagar, Bandra West, Koregaon Park"
                  className="w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
                />
                <span className="text-xs text-[#123524]/60">
                  Helps highlight meetups closest to your neighborhood. You can edit this anytime.
                </span>
              </label>
            </div>
          )}

          {step === 2 && (
            <HobbyTagSelector
              value={formData.interests}
              onChange={(nextInterests) => {
                setFormData((prev) => ({ ...prev, interests: nextInterests }));
                setError('');
              }}
              label="Select your favorite hobbies & activities *"
              helperText="Choose at least 1 hobby you'd enjoy doing with new people."
            />
          )}

          {step === 3 && (
            <div className="space-y-5">
              <ConnectionPreferenceSelector
                value={formData.connectionPreference}
                onChange={(nextPref) =>
                  setFormData((prev) => ({ ...prev, connectionPreference: nextPref }))
                }
                label="What connections are you open to?"
              />

              <label className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#123524]">
                    Short Bio (Optional)
                  </span>
                  <span className="text-xs text-[#123524]/55 tabular-nums">
                    {formData.bio.length}/500
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={formData.bio}
                  onChange={(e) => setFormData((prev) => ({ ...prev, bio: e.target.value }))}
                  placeholder="e.g., Weekend park runner, filter coffee fan, always down for doubles badminton..."
                  className="w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
                />
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#123524]/10">
            {step > 1 ? (
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={saving}
                onClick={() => {
                  setError('');
                  setStep((prev) => Math.max(1, prev - 1));
                }}
              >
                <ArrowLeft className="w-4 h-4 mr-1.5" />
                Previous
              </Button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2.5">
              {step < 3 ? (
                <Button type="button" variant="primary" size="md" loading={saving} onClick={handleNextStep}>
                  Save &amp; Continue
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              ) : (
                <Button type="submit" variant="lime" size="md" loading={saving}>
                  <CheckCircle2 className="w-4 h-4 mr-1.5" />
                  {isAlreadyComplete ? 'Save Preferences' : 'Complete Onboarding'}
                </Button>
              )}
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={<LoadingState message="Loading onboarding..." />}>
        <OnboardingContent />
      </Suspense>
    </ProtectedRoute>
  );
}
