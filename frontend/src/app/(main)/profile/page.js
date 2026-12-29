'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import ProtectedRoute from '../../../components/auth/ProtectedRoute.js';
import ProfileForm from '../../../components/profile/ProfileForm.js';
import PrivacySettingsForm from '../../../components/profile/PrivacySettingsForm.js';
import BlockedUsersList from '../../../components/profile/BlockedUsersList.js';
import AccountSafetyModal from '../../../components/profile/AccountSafetyModal.js';
import ChangePasswordForm from '../../../components/profile/ChangePasswordForm.js';
import ProfileCompletionCard, {
  calculateProfileCompletion,
} from '../../../components/profile/ProfileCompletionCard.js';
import { userService } from '../../../services/user.service.js';
import { useAuth } from '../../../context/AuthContext.js';
import LoadingState from '../../../components/common/LoadingState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import BackButton from '../../../components/common/BackButton.js';
import AvatarPhoto from '../../../components/common/AvatarPhoto.js';
import { Eye, AlertOctagon, UploadCloud } from 'lucide-react';
import { formatDate } from '../../../utils/formatters.js';
import { formatLocationLine } from '../../../utils/city.js';
import {
  normalizeGenderValue,
  normalizeConnectionPreferenceValue,
} from '../../../constants/categories.js';

const VISIBILITY_LABELS = {
  public: 'Public',
  members_only: 'Members Only',
  matches_only: 'Matches Only',
};

const VALID_TAB_IDS = ['overview', 'edit', 'privacy', 'password', 'blocked', 'safety'];

function ProfileContent() {
  const { updateUser, profileCompletion, setProfileCompletion } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const photoPendingParam = searchParams.get('photoUploadPending') === '1';
  const requestedTabParam = searchParams.get('tab');
  const requestedFieldParam = searchParams.get('field') || '';
  const initialTab = VALID_TAB_IDS.includes(requestedTabParam)
    ? requestedTabParam
    : photoPendingParam
      ? 'edit'
      : 'overview';

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [focusField, setFocusField] = useState(requestedFieldParam);

  useEffect(() => {
    if (requestedTabParam && VALID_TAB_IDS.includes(requestedTabParam)) {
      setActiveTab(requestedTabParam);
    } else if (!requestedTabParam && !photoPendingParam) {
      setActiveTab('overview');
    }
    setFocusField(requestedFieldParam || '');
  }, [requestedTabParam, requestedFieldParam, photoPendingParam]);

  const selectTab = useCallback(
    (nextTab, nextField = '') => {
      const targetTab = VALID_TAB_IDS.includes(nextTab) ? nextTab : 'overview';
      setActiveTab(targetTab);
      setFocusField(nextField || '');

      if (targetTab === 'overview') {
        router.replace('/profile', { scroll: false });
      } else if (nextField) {
        router.replace(`/profile?tab=${targetTab}&field=${encodeURIComponent(nextField)}`, {
          scroll: false,
        });
      } else {
        router.replace(`/profile?tab=${targetTab}`, { scroll: false });
      }
    },
    [router]
  );

  const fetchProfileData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileRes, completionRes] = await Promise.all([
        userService.getProfile(),
        userService.getProfileCompletion().catch(() => null),
      ]);

      const fetchedProfile = profileRes?.data?.profile || null;
      if (fetchedProfile) {
        setProfile(fetchedProfile);
        updateUser(fetchedProfile);
      }
      const resolvedCompletion =
        completionRes?.data?.completion ||
        completionRes?.data ||
        (fetchedProfile ? calculateProfileCompletion(fetchedProfile) : null);
      if (resolvedCompletion) {
        setProfileCompletion(resolvedCompletion);
      }
    } catch (err) {
      setError(err.message || 'Could not load profile details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfileData();
  }, []);

  const handleProfileUpdated = (updated, meta = {}) => {
    setProfile(updated);
    updateUser(updated);

    userService
      .getProfileCompletion()
      .then((res) => {
        const resolved = res?.data?.completion || res?.data || null;
        if (resolved && typeof resolved.percentage === 'number') {
          setProfileCompletion(resolved);
        }
      })
      .catch(() => null);

    // Return to Profile overview after explicit form saves, but keep editor open for inline photo updates
    if (meta?.source === 'form' || meta?.source === 'privacy') {
      selectTab('overview');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const effectiveCompletion =
    profileCompletion || (profile ? calculateProfileCompletion(profile) : null);

  if (loading) {
    return <LoadingState message="Loading your profile..." />;
  }

  if (error || !profile) {
    return (
      <ErrorState
        title="Could not load profile"
        message={error || 'Failed to retrieve profile data.'}
        onRetry={fetchProfileData}
      />
    );
  }

  const visibilityLabel =
    VISIBILITY_LABELS[profile?.privacy?.profileVisibility] || 'Members Only';

  const tabs = [
    { id: 'overview', label: 'Profile' },
    { id: 'edit', label: 'Edit Profile' },
    { id: 'privacy', label: 'Privacy Settings' },
    { id: 'password', label: 'Change Password' },
    { id: 'blocked', label: 'Blocked Users' },
    { id: 'safety', label: 'Account Safety' },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-5 pb-4">
      <div className="flex items-center justify-between gap-3">
        <BackButton fallbackHref="/dashboard" label="My Hub" />
        <Link
          href="/notifications"
          className="px-4 py-2 rounded-full bg-white border border-[#123524]/15 text-[#123524] hover:bg-[#123524]/5 text-xs font-semibold transition-colors"
        >
          Notification Preferences
        </Link>
      </div>

      {photoPendingParam && (
        <div
          role="status"
          className="px-4 py-3.5 rounded-2xl bg-[#FDE69A] text-[#123524] flex items-center gap-2.5 text-xs font-semibold"
        >
          <UploadCloud className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            Your account was created! Upload your profile photo below whenever you are ready.
          </span>
        </div>
      )}

      {/* Accessible Pill Sub-Navigation */}
      <div
        role="tablist"
        aria-label="Profile and account settings"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          const isSafety = tab.id === 'safety';
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => selectTab(tab.id)}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? isSafety
                    ? 'bg-[#FEE2E2] text-[#991B1B]'
                    : 'bg-[#123524] text-[#F8F5EE]'
                  : isSafety
                  ? 'bg-white border border-[#BA1A1A]/25 text-[#991B1B] hover:bg-[#FEE2E2]/50'
                  : 'bg-white border border-[#123524]/15 text-[#123524] hover:bg-[#123524]/5'
              }`}
            >
              {isSafety && <AlertOctagon className="w-3.5 h-3.5 inline mr-1.5 -mt-0.5" />}
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {effectiveCompletion && (
            <ProfileCompletionCard
              completion={effectiveCompletion}
              onNavigateTab={(tab, field) => selectTab(tab || 'edit', field || '')}
            />
          )}

          <section className="bg-white border border-[#123524]/12 rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#123524]/10">
              <div className="flex items-center gap-4">
                <AvatarPhoto
                  src={profile.profilePicture}
                  name={profile.fullName}
                  sizeClass="w-16 h-16 sm:w-20 sm:h-20 text-xl"
                  shapeClass="rounded-3xl"
                  fallbackBgClass="bg-[#123524] text-[#B5F261]"
                />

                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#123524]">
                    {profile.fullName}
                  </h1>
                  <p className="text-xs sm:text-sm text-[#123524]/70 mt-0.5">
                    {formatLocationLine(profile.city, profile.locality) || 'City not set'}
                    {normalizeGenderValue(profile.gender)
                      ? ` · ${normalizeGenderValue(profile.gender)}`
                      : ''}
                    {profile.createdAt ? ` · Joined ${formatDate(profile.createdAt)}` : ''}
                  </p>
                  {normalizeConnectionPreferenceValue(profile.connectionPreference) && (
                    <span className="inline-block mt-2 px-3 py-0.5 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold">
                      Open to: {normalizeConnectionPreferenceValue(profile.connectionPreference)}
                    </span>
                  )}
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F8F5EE] border border-[#123524]/12 text-[#123524] text-xs font-semibold">
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Visibility: {visibilityLabel}</span>
              </span>
            </div>

            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#123524]/60">
                About Me
              </h2>
              <p className="text-sm sm:text-base text-[#123524]/85 leading-relaxed">
                {profile.bio ||
                  'No bio added yet. Share your favorite weekend sports or hobbies so attendees can get to know you.'}
              </p>
            </div>

            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#123524]/60">
                Interests &amp; Hobbies
              </h2>
              {profile.interests && profile.interests.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {profile.interests.map((tag, idx) => (
                    <span
                      key={idx}
                      className="px-3.5 py-1 rounded-full bg-[#C6E9D1] text-[#123524] text-xs font-semibold capitalize"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#123524]/65">
                  No hobbies selected yet.{' '}
                  <button
                    type="button"
                    onClick={() => selectTab('edit', 'interests')}
                    className="font-bold text-[#123524] underline cursor-pointer"
                  >
                    Add hobbies
                  </button>
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'edit' && (
        <section className="bg-white border border-[#123524]/12 rounded-3xl p-6 sm:p-8 space-y-5">
          <h1 className="font-display text-2xl font-extrabold text-[#123524]">Edit Profile</h1>
          <ProfileForm
            initialProfile={profile}
            onProfileUpdated={handleProfileUpdated}
            onCancel={() => selectTab('overview')}
            focusField={focusField}
          />
        </section>
      )}

      {activeTab === 'privacy' && (
        <section className="bg-white border border-[#123524]/12 rounded-3xl p-6 sm:p-8">
          <PrivacySettingsForm
            initialPrivacy={profile.privacy}
            onPrivacyUpdated={handleProfileUpdated}
            onCancel={() => selectTab('overview')}
          />
        </section>
      )}

      {activeTab === 'password' && (
        <section className="bg-white border border-[#123524]/12 rounded-3xl p-6 sm:p-8">
          <ChangePasswordForm />
        </section>
      )}

      {activeTab === 'blocked' && (
        <section className="bg-white border border-[#123524]/12 rounded-3xl p-6 sm:p-8">
          <BlockedUsersList />
        </section>
      )}

      {activeTab === 'safety' && (
        <section className="bg-white border border-[#BA1A1A]/20 rounded-3xl p-6 sm:p-8">
          <AccountSafetyModal />
        </section>
      )}
    </div>
  );
}

export default function ProfilePage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={<LoadingState message="Loading your profile..." />}>
        <ProfileContent />
      </Suspense>
    </ProtectedRoute>
  );
}
