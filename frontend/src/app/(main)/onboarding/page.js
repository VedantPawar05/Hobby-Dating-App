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
import { userService } from '../../../services/user.service.js';
import BackButton from '../../../components/common/BackButton.js';
import Button from '../../../components/common/Button.js';
import LoadingState from '../../../components/common/LoadingState.js';
import HobbyTagSelector from '../../../components/profile/HobbyTagSelector.js';
import ConnectionPreferenceSelector from '../../../components/profile/ConnectionPreferenceSelector.js';

const STEPS = [
  { id: 1, title: 'Your Neighborhood', icon: MapPin },
  { id: 2, title: 'Favourite Hobbies', icon: Sparkles },
  { id: 3, title: 'Preferences & Vibe', icon: HeartHandshake },
];

function OnboardingContent() {
  const { user, updateUser } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const redirectTo = searchParams.get('redirect') || '/events';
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

    // Resume at first incomplete step across refreshes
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

    const trimmedCity = formData.city.trim();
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
      setStep((prev) => Math.min(3, prev + 1));
    }
  };

  const handleCompleteOnboarding = async (e) => {
    e.preventDefault();
    const saved = await persistProgress(true);
    if (saved) {
      setSuccess('Your VibeMeet profile is ready! Redirecting you to activities...');
      const safeTarget =
        redirectTo.startsWith('/') && !redirectTo.startsWith('//') ? redirectTo : '/events';
      setTimeout(() => {
        router.replace(safeTarget);
      }, 600);
    }
  };

  const completedCount =
    (formData.city.trim().length >= 2 ? 1 : 0) +
    (formData.interests.length > 0 ? 1 : 0) +
    (formData.connectionPreference ? 1 : 0);

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton fallbackHref="/events" label="Back" />
        {isAlreadyComplete && (
          <Link
            href="/events"
            className="font-label text-label-md text-light-primary hover:underline"
          >
            Back to Explore Events
          </Link>
        )}
      </div>

      <section className="bg-light-surface-container border border-light-outline-variant rounded-xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isAlreadyComplete ? 'Update Preferences' : 'Welcome to VibeMeet'}</span>
          </div>
          <h1 className="font-headline text-headline-md text-charcoal-text">
            {isAlreadyComplete ? 'Fine-tune your meetup preferences' : 'Personalize your experience'}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Tell us where you hang out and what activities you love so you see relevant local
            gatherings. Your progress saves automatically at every step.
          </p>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-3 gap-2">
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
                className={`rounded-lg border p-3 text-left transition-colors ${
                  isActive
                    ? 'border-emerald-primary bg-sage-secondary/60 text-deep-emerald'
                    : isDone
                    ? 'border-emerald-primary/40 bg-primary-95/40 text-deep-emerald'
                    : 'border-light-outline-variant bg-light-surface text-light-on-surface-variant'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-[11px] font-bold">
                    {item.id}/{STEPS.length}
                  </span>
                </div>
                <p className="font-label text-label-sm mt-1.5 truncate">{item.title}</p>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-light-on-surface-variant">
          Onboarding progress: {completedCount} of 3 essentials set
          {!user?.isEmailVerified && (
            <>
              {' '}
              · Remember to verify your email via the link sent to{' '}
              <span className="font-semibold text-charcoal-text">{user?.email}</span>.
            </>
          )}
        </p>

        {photoUploadPending && (
          <div className="p-3.5 rounded-md bg-tertiary-95 border border-warm-amber text-tertiary-20 text-body-sm">
            Account created! Photo upload can be completed later in{' '}
            <Link href="/profile" className="font-semibold underline">
              Profile Settings
            </Link>
            .
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-md bg-light-error-container border border-light-error text-light-on-error-container text-body-sm"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-start gap-2.5 p-3.5 rounded-md bg-primary-95 border border-emerald-primary text-deep-emerald text-body-sm"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleCompleteOnboarding} className="space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-charcoal-text">City *</span>
                <input
                  type="text"
                  name="city"
                  required
                  value={formData.city}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, city: e.target.value }));
                    setError('');
                  }}
                  placeholder="e.g. Mumbai, Pune, Bengaluru"
                  className="w-full rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-charcoal-text">
                  Area or Locality (Optional)
                </span>
                <input
                  type="text"
                  name="locality"
                  maxLength={100}
                  value={formData.locality}
                  onChange={(e) => setFormData((prev) => ({ ...prev, locality: e.target.value }))}
                  placeholder="e.g. Bandra West, Koregaon Park, Indiranagar"
                  className="w-full rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
                />
                <span className="text-xs text-light-on-surface-variant">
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
              label="Select your favourite hobbies & activities *"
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
                  <span className="font-label text-label-md text-charcoal-text">
                    Short Bio (Optional)
                  </span>
                  <span className="text-xs text-light-on-surface-variant">
                    {formData.bio.length}/500
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={formData.bio}
                  onChange={(e) => setFormData((prev) => ({ ...prev, bio: e.target.value }))}
                  placeholder="Weekend trail runner, specialty coffee fan, always down for board games..."
                  className="w-full rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
                />
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-light-outline-variant">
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
                <Button type="submit" variant="primary" size="md" loading={saving}>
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
