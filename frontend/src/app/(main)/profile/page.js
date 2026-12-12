'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import ProtectedRoute from '../../../components/auth/ProtectedRoute.js';
import ProfileForm from '../../../components/profile/ProfileForm.js';
import PrivacySettingsForm from '../../../components/profile/PrivacySettingsForm.js';
import BlockedUsersList from '../../../components/profile/BlockedUsersList.js';
import AccountSafetyModal from '../../../components/profile/AccountSafetyModal.js';
import ChangePasswordForm from '../../../components/profile/ChangePasswordForm.js';
import ProfileCompletionCard from '../../../components/profile/ProfileCompletionCard.js';
import { userService } from '../../../services/user.service.js';
import { useAuth } from '../../../context/AuthContext.js';
import LoadingState from '../../../components/common/LoadingState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import BackButton from '../../../components/common/BackButton.js';
import { Eye, AlertOctagon, UploadCloud } from 'lucide-react';
import { formatDate } from '../../../utils/formatters.js';

const VISIBILITY_LABELS = {
  public: 'Public',
  members_only: 'Members Only',
  matches_only: 'Matches Only',
};

function ProfileContent() {
  const { updateUser } = useAuth();
  const searchParams = useSearchParams();
  const photoPendingParam = searchParams.get('photoUploadPending') === '1';

  const [profile, setProfile] = useState(null);
  const [completion, setCompletion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState(photoPendingParam ? 'edit' : 'overview');

  const fetchProfileData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileRes, completionRes] = await Promise.all([
        userService.getProfile(),
        userService.getProfileCompletion().catch(() => null),
      ]);

      if (profileRes?.data?.profile) {
        setProfile(profileRes.data.profile);
      }
      if (completionRes?.data?.completion) {
        setCompletion(completionRes.data.completion);
      } else if (completionRes?.data) {
        setCompletion(completionRes.data);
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

  const handleProfileUpdated = (updated) => {
    setProfile(updated);
    updateUser(updated);
    userService
      .getProfileCompletion()
      .then((res) => {
        if (res?.data?.completion) setCompletion(res.data.completion);
        else if (res?.data) setCompletion(res.data);
      })
      .catch(() => null);
  };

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

  const initials = profile.fullName
    ? profile.fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p.charAt(0).toUpperCase())
        .join('')
    : 'VM';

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
    <div className="max-w-4xl mx-auto flex flex-col gap-5 sm:gap-gutter-lg pb-12">
      <div className="flex items-center justify-between">
        <BackButton fallbackHref="/dashboard" label="My Hub" />
        {activeTab === 'overview' && (
          <button
            type="button"
            onClick={() => setActiveTab('edit')}
            className="sm:hidden px-3.5 py-1.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
          >
            Edit Profile
          </button>
        )}
      </div>

      {/* Photo upload pending reminder after registration */}
      {photoPendingParam && (
        <div
          role="status"
          className="px-4 py-3 rounded-lg bg-tertiary-95 border border-warm-amber text-tertiary-20 flex items-center gap-2.5 text-body-sm"
        >
          <UploadCloud className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            Your account was created! Upload your profile photo below whenever you are ready.
          </span>
        </div>
      )}

      {/* Sub-navigation Tabs matching ProfileDesktop & ProfileMobile */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant pb-3">
        <div className="flex gap-2 overflow-x-auto pb-1 sm:pb-0">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            const isSafety = tab.id === 'safety';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full sm:rounded-md font-label text-label-sm sm:text-label-md whitespace-nowrap transition-colors ${
                  active
                    ? isSafety
                      ? 'bg-light-error-container text-light-on-error-container'
                      : 'bg-sage-secondary text-deep-emerald'
                    : isSafety
                    ? 'bg-light-surface-container sm:bg-transparent border sm:border-0 border-light-outline-variant text-light-error hover:bg-light-error-container/60'
                    : 'bg-light-surface-container sm:bg-transparent border sm:border-0 border-light-outline-variant text-light-on-surface-variant hover:bg-sage-secondary'
                }`}
              >
                {isSafety && <AlertOctagon className="w-3.5 h-3.5 inline mr-1.5 -mt-0.5" />}
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'overview' && (
          <button
            type="button"
            onClick={() => setActiveTab('edit')}
            className="hidden sm:inline-block px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-md transition-colors"
          >
            Edit Profile
          </button>
        )}
      </div>

      {/* Overview Tab matching ProfileDesktop & ProfileMobile */}
      {activeTab === 'overview' && (
        <>
          {completion && (
            <ProfileCompletionCard
              completion={completion}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}

          <section className="bg-light-surface-container border border-light-outline-variant rounded-xl p-5 sm:p-gutter-xl flex flex-col gap-5 sm:gap-gutter-lg shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 sm:gap-4">
                {profile.profilePicture ? (
                  <img
                    src={profile.profilePicture}
                    alt={profile.fullName}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-emerald-primary shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-sage-secondary border-2 border-emerald-primary text-deep-emerald flex items-center justify-center font-headline text-headline-sm sm:text-headline-md font-extrabold shrink-0">
                    {initials}
                  </div>
                )}

                <div>
                  <h1 className="font-headline text-headline-sm sm:text-headline-md text-charcoal-text">
                    {profile.fullName}
                  </h1>
                  <p className="font-body text-body-sm sm:text-body-md text-light-on-surface-variant">
                    {profile.city || 'City not set'}
                    {profile.gender ? ` · ${profile.gender}` : ''}
                    {profile.createdAt ? ` · Joined ${formatDate(profile.createdAt)}` : ''}
                  </p>
                  {profile.connectionPreference && (
                    <span className="inline-block mt-1.5 px-3 py-0.5 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm">
                      Looking for: {profile.connectionPreference}
                    </span>
                  )}
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface border border-light-outline-variant text-light-on-surface-variant font-label text-label-sm">
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Visibility: {visibilityLabel}</span>
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <h2 className="font-label text-label-sm sm:text-label-md uppercase tracking-wider text-light-on-surface-variant">
                About Me
              </h2>
              <p className="font-body text-body-md sm:text-body-lg text-charcoal-text">
                {profile.bio ||
                  'No bio added yet. Share your favorite weekend sports or hobbies so attendees can get to know you.'}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <h2 className="font-label text-label-sm sm:text-label-md uppercase tracking-wider text-light-on-surface-variant">
                Interests
              </h2>
              {profile.interests && profile.interests.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 sm:gap-2">
                  {profile.interests.map((tag, idx) => (
                    <span
                      key={idx}
                      className="px-3 sm:px-3.5 py-1 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm sm:text-label-md capitalize"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-body-sm text-light-on-surface-variant">
                  No hobbies selected yet.{' '}
                  <button
                    type="button"
                    onClick={() => setActiveTab('edit')}
                    className="text-light-primary font-semibold hover:underline"
                  >
                    Add hobbies
                  </button>
                </p>
              )}
            </div>
          </section>
        </>
      )}

      {activeTab === 'edit' && (
        <section className="bg-light-surface-container border border-light-outline-variant rounded-xl p-5 sm:p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
          <h1 className="font-headline text-headline-sm sm:text-headline-md text-charcoal-text">
            Edit Profile
          </h1>
          <ProfileForm initialProfile={profile} onProfileUpdated={handleProfileUpdated} />
        </section>
      )}

      {activeTab === 'privacy' && (
        <section className="bg-light-surface-container border border-light-outline-variant rounded-xl p-5 sm:p-gutter-xl shadow-sm">
          <PrivacySettingsForm
            initialPrivacy={profile.privacy}
            onPrivacyUpdated={handleProfileUpdated}
          />
        </section>
      )}

      {activeTab === 'password' && (
        <section className="bg-light-surface-container border border-light-outline-variant rounded-xl p-5 sm:p-gutter-xl shadow-sm">
          <ChangePasswordForm />
        </section>
      )}

      {activeTab === 'blocked' && (
        <section className="bg-light-surface-container border border-light-outline-variant rounded-xl p-5 sm:p-gutter-xl shadow-sm">
          <BlockedUsersList />
        </section>
      )}

      {activeTab === 'safety' && (
        <section className="bg-light-surface-container border border-light-outline-variant rounded-xl p-5 sm:p-gutter-xl shadow-sm">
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
