'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  MapPin,
  HeartHandshake,
  ShieldCheck,
  ShieldBan,
  Flag,
  Calendar,
  AlertCircle,
  UserCheck,
} from 'lucide-react';
import Modal from '../common/Modal.js';
import LoadingState from '../common/LoadingState.js';
import Button from '../common/Button.js';
import ConfirmDialog from '../common/ConfirmDialog.js';
import { useAuth } from '../../context/AuthContext.js';
import { userService } from '../../services/user.service.js';
import { formatDate } from '../../utils/formatters.js';
import { formatLocationLine } from '../../utils/city.js';
import {
  normalizeGenderValue,
  normalizeConnectionPreferenceValue,
} from '../../constants/categories.js';

export function PublicProfileModal({
  isOpen,
  userId,
  initialUser = null,
  isBlocked = false,
  onClose,
  onBlockChange,
  onReportUser,
}) {
  const { user: currentUser } = useAuth();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState({ status: null, message: '' });
  const [actionFeedback, setActionFeedback] = useState({ type: null, message: '' });
  const [confirmBlockOpen, setConfirmBlockOpen] = useState(false);
  const [blockLoading, setBlockLoading] = useState(false);

  const isSelf = Boolean(currentUser?._id && userId && currentUser._id.toString() === userId.toString());

  const loadPublicProfile = useCallback(async () => {
    if (!isOpen || !userId) return;
    setLoading(true);
    setError({ status: null, message: '' });
    try {
      const res = await userService.getPublicProfile(userId);
      setProfile(res?.data?.profile || null);
    } catch (err) {
      setProfile(null);
      setError({
        status: err?.status || null,
        message: err?.message || 'Unable to load member profile.',
      });
    } finally {
      setLoading(false);
    }
  }, [isOpen, userId]);

  useEffect(() => {
    if (isOpen) {
      setActionFeedback({ type: null, message: '' });
      setConfirmBlockOpen(false);
      loadPublicProfile();
    } else {
      setProfile(null);
      setError({ status: null, message: '' });
    }
  }, [isOpen, loadPublicProfile]);

  const handleConfirmBlock = async (reasonText = '') => {
    if (!userId || blockLoading) return;
    setBlockLoading(true);
    setActionFeedback({ type: null, message: '' });
    try {
      await userService.blockUser(userId, String(reasonText || '').trim().slice(0, 200));
      setConfirmBlockOpen(false);
      setActionFeedback({
        type: 'success',
        message: `${profile?.fullName || initialUser?.fullName || 'Member'} has been blocked.`,
      });
      onBlockChange?.({ userId, blocked: true });
      setProfile(null);
      setError({ status: 403, message: 'Access to this profile is restricted' });
    } catch (err) {
      setConfirmBlockOpen(false);
      setActionFeedback({
        type: 'error',
        message: err?.message || 'Could not block user. Please try again.',
      });
    } finally {
      setBlockLoading(false);
    }
  };

  const handleUnblock = async () => {
    if (!userId || blockLoading) return;
    setBlockLoading(true);
    setActionFeedback({ type: null, message: '' });
    try {
      await userService.unblockUser(userId);
      setActionFeedback({
        type: 'success',
        message: `${initialUser?.fullName || 'Member'} has been unblocked.`,
      });
      onBlockChange?.({ userId, blocked: false });
      await loadPublicProfile();
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err?.message || 'Could not unblock user. Please try again.',
      });
    } finally {
      setBlockLoading(false);
    }
  };

  const displayName = profile?.fullName || initialUser?.fullName || 'Member Profile';
  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('') || 'VM';

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} title="Member Profile" maxWidth="max-w-lg">
        <div className="flex flex-col gap-4">
          {actionFeedback.message && (
            <div
              role={actionFeedback.type === 'error' ? 'alert' : 'status'}
              className={`px-3.5 py-2.5 rounded-md border text-body-sm flex items-start gap-2 ${
                actionFeedback.type === 'error'
                  ? 'bg-light-error-container border-light-error text-light-on-error-container'
                  : 'bg-primary-95 border-emerald-primary text-deep-emerald'
              }`}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{actionFeedback.message}</span>
            </div>
          )}

          {loading ? (
            <div className="py-6">
              <LoadingState message="Loading member profile..." />
            </div>
          ) : error.message ? (
            <div className="flex flex-col gap-4 py-2">
              <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex items-start gap-3">
                <AlertCircle
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    isBlocked || error.status === 403 ? 'text-tertiary-20' : 'text-light-error'
                  }`}
                  aria-hidden="true"
                />
                <div className="space-y-1 text-body-sm">
                  <p className="font-title text-title-md text-charcoal-text">
                    {isBlocked
                      ? 'Member Blocked'
                      : error.status === 404
                      ? 'Profile Unavailable'
                      : error.status === 403
                      ? 'Profile Restricted'
                      : 'Could Not Load Profile'}
                  </p>
                  <p className="text-light-on-surface-variant">{error.message}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {!isBlocked && (
                  <Button variant="outline" size="sm" onClick={loadPublicProfile}>
                    Retry
                  </Button>
                )}
                {isBlocked && !isSelf && (
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={blockLoading}
                    onClick={handleUnblock}
                  >
                    <UserCheck className="w-4 h-4 mr-1.5" aria-hidden="true" />
                    Unblock Member
                  </Button>
                )}
                {!isSelf && onReportUser && error.status !== 404 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onClose?.();
                      onReportUser({ _id: userId, fullName: displayName });
                    }}
                  >
                    <Flag className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                    Report
                  </Button>
                )}
              </div>
            </div>
          ) : profile ? (
            <>
              {/* Header */}
              <div className="flex items-center gap-4">
                {profile.profilePicture ? (
                  <img
                    src={profile.profilePicture}
                    alt={profile.fullName}
                    className="w-16 h-16 rounded-full object-cover border-2 border-emerald-primary shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-sage-secondary text-deep-emerald border-2 border-emerald-primary flex items-center justify-center font-headline text-title-lg font-bold shrink-0">
                    {initials}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <h4 className="font-headline text-headline-sm text-charcoal-text truncate">
                    {profile.fullName}
                  </h4>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-light-on-surface-variant mt-0.5">
                    {formatLocationLine(profile.city, profile.locality) && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-emerald-primary shrink-0" aria-hidden="true" />
                        <span>{formatLocationLine(profile.city, profile.locality)}</span>
                      </span>
                    )}
                    {normalizeConnectionPreferenceValue(profile.connectionPreference) && (
                      <span className="inline-flex items-center gap-1">
                        <HeartHandshake className="w-3.5 h-3.5 text-coral-match shrink-0" aria-hidden="true" />
                        <span>
                          Open to:{' '}
                          {normalizeConnectionPreferenceValue(profile.connectionPreference)}
                        </span>
                      </span>
                    )}
                  </div>
                  {normalizeGenderValue(profile.gender) && (
                    <p className="text-label-sm text-light-on-surface-variant mt-1">
                      {normalizeGenderValue(profile.gender)}
                    </p>
                  )}
                </div>
              </div>

              {/* Bio */}
              <div className="rounded-lg bg-light-surface border border-light-outline-variant p-4">
                <span className="block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant mb-1">
                  About
                </span>
                <p className="font-body text-body-md text-charcoal-text whitespace-pre-line">
                  {profile.bio || 'No bio added yet.'}
                </p>
              </div>

              {/* Interests (respects backend privacy.showInterests) */}
              {Array.isArray(profile.interests) && profile.interests.length > 0 && (
                <div>
                  <span className="block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant mb-2">
                    Interests
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {profile.interests.map((interest) => (
                      <span
                        key={interest}
                        className="px-3 py-1 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm capitalize"
                      >
                        {interest}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Metadata Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm text-light-on-surface-variant pt-2 border-t border-light-outline-variant">
                {profile.createdAt && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Member since {formatDate(profile.createdAt)}</span>
                  </span>
                )}
                {profile.privacy?.profileVisibility && (
                  <span className="inline-flex items-center gap-1 text-label-sm capitalize">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-primary" aria-hidden="true" />
                    <span>{profile.privacy.profileVisibility.replace('_', ' ')}</span>
                  </span>
                )}
              </div>

              {/* Safety Actions */}
              {!isSelf && currentUser && (
                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-light-outline-variant">
                  {onReportUser && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        onClose?.();
                        onReportUser({ _id: profile._id, fullName: profile.fullName });
                      }}
                    >
                      <Flag className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                      Report Member
                    </Button>
                  )}

                  {isBlocked ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={blockLoading}
                      onClick={handleUnblock}
                    >
                      <UserCheck className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                      Unblock
                    </Button>
                  ) : (
                    <Button
                      variant="danger"
                      size="sm"
                      loading={blockLoading}
                      onClick={() => setConfirmBlockOpen(true)}
                    >
                      <ShieldBan className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                      Block Member
                    </Button>
                  )}
                </div>
              )}
            </>
          ) : null}
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmBlockOpen}
        title={`Block ${displayName}?`}
        description="Blocking this member hides them from your mixer discovery and prevents either of you from initiating new conversations or sending messages."
        confirmLabel="Block Member"
        confirmVariant="danger"
        showReason
        requireReason={false}
        reasonLabel="Reason (Optional)"
        reasonPlaceholder="Optional note (up to 200 characters)..."
        loading={blockLoading}
        onConfirm={handleConfirmBlock}
        onClose={() => setConfirmBlockOpen(false)}
      />
    </>
  );
}

export default PublicProfileModal;
