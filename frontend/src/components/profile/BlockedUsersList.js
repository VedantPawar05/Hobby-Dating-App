'use client';

import React, { useState, useEffect } from 'react';
import { userService } from '../../services/user.service.js';
import LoadingState from '../common/LoadingState.js';
import { ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';

export default function BlockedUsersList() {
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unblockingId, setUnblockingId] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const fetchBlockedUsers = async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await userService.getBlockedUsers();
      if (res?.data?.blockedUsers) {
        setBlockedUsers(res.data.blockedUsers);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load blocked users list.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlockedUsers();
  }, []);

  const handleUnblock = async (targetUserId, targetName) => {
    setUnblockingId(targetUserId);
    setSuccessMessage('');
    setErrorMessage('');
    try {
      await userService.unblockUser(targetUserId);
      setBlockedUsers((prev) => prev.filter((u) => u._id !== targetUserId));
      setSuccessMessage(`Unblocked ${targetName || 'user'} successfully.`);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to unblock user. Please try again.');
    } finally {
      setUnblockingId(null);
    }
  };

  if (loading) {
    return <LoadingState message="Loading blocked members list..." />;
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      <div>
        <h2 className="font-headline text-headline-sm sm:text-headline-md text-charcoal-text">
          Blocked Users
        </h2>
        <p className="text-body-sm sm:text-body-md text-light-on-surface-variant mt-0.5">
          Blocked members cannot see you in mixers or send you private messages.
        </p>
      </div>

      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-3 px-4 py-3 rounded-md bg-primary-95 border border-emerald-primary text-deep-emerald"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="text-body-sm">{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-3 px-4 py-3 rounded-md bg-light-error-container border border-light-error text-light-on-error-container"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="text-body-sm">{errorMessage}</span>
        </div>
      )}

      {blockedUsers.length === 0 ? (
        <div className="bg-light-surface-container border border-light-outline-variant rounded-lg p-8 sm:p-12 flex flex-col items-center text-center gap-3">
          <div className="w-12 h-12 rounded-full bg-sage-secondary text-deep-emerald flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </div>
          <h3 className="font-title text-title-lg text-charcoal-text">No blocked users</h3>
          <p className="text-body-md text-light-on-surface-variant max-w-sm">
            You haven&apos;t blocked anyone. You can report or block a member from an event or
            mixer.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {blockedUsers.map((blocked) => {
            const initials = blocked.fullName
              ? blocked.fullName
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p.charAt(0).toUpperCase())
                  .join('')
              : 'U';

            return (
              <div
                key={blocked._id}
                className="bg-light-surface-container border border-light-outline-variant rounded-lg p-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {blocked.profilePicture ? (
                    <img
                      src={blocked.profilePicture}
                      alt={blocked.fullName}
                      className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover border border-light-outline-variant shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-sage-secondary text-deep-emerald flex items-center justify-center font-bold shrink-0">
                      {initials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-title text-title-md text-charcoal-text truncate">
                      {blocked.fullName}
                    </p>
                    <p className="text-body-sm text-light-on-surface-variant truncate">
                      {blocked.city || 'Location hidden'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={unblockingId === blocked._id}
                  onClick={() => handleUnblock(blocked._id, blocked.fullName)}
                  className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-md border border-light-outline text-charcoal-text hover:bg-sage-secondary font-label text-label-md shrink-0 disabled:opacity-50"
                >
                  {unblockingId === blocked._id ? 'Unblocking...' : 'Unblock'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
