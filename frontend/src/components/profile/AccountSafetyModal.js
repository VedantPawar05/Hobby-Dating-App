'use client';

import React, { useState } from 'react';
import { userService } from '../../services/user.service.js';
import { useAuth } from '../../context/AuthContext.js';
import Button from '../common/Button.js';
import Input from '../common/Input.js';
import Modal from '../common/Modal.js';
import { AlertTriangle, PowerOff, UserMinus, ShieldAlert } from 'lucide-react';

export default function AccountSafetyModal() {
  const { logout } = useAuth();

  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [deactivatePassword, setDeactivatePassword] = useState('');
  const [deactivateReason, setDeactivateReason] = useState('');
  const [deactivating, setDeactivating] = useState(false);
  const [deactivateError, setDeactivateError] = useState('');

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const handleDeactivate = async (e) => {
    e.preventDefault();
    setDeactivating(true);
    setDeactivateError('');

    try {
      await userService.deactivateAccount(deactivatePassword, deactivateReason);
      await logout();
      if (typeof window !== 'undefined') {
        window.location.href = '/login?deactivated=true';
      }
    } catch (err) {
      setDeactivateError(err.message || 'Incorrect password or deactivation failed.');
      setDeactivating(false);
    }
  };

  const handleDelete = async (e) => {
    e.preventDefault();
    if (deleteConfirmation !== 'DELETE') {
      setDeleteError('You must type "DELETE" exactly to confirm permanent account deletion.');
      return;
    }

    setDeleting(true);
    setDeleteError('');

    try {
      await userService.deleteAccount(deletePassword, deleteConfirmation, deleteReason);
      await logout();
      if (typeof window !== 'undefined') {
        window.location.href = '/login?deleted=true';
      }
    } catch (err) {
      setDeleteError(err.message || 'Account deletion failed. Verify your password.');
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="p-4 rounded-lg bg-tertiary-95 border border-warm-amber text-tertiary-20 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-body-sm flex flex-col gap-0.5">
          <p className="font-title text-title-md text-charcoal-text">
            Account Security &amp; Danger Zone
          </p>
          <p>
            Temporarily pause your activity or permanently remove your personal profile from
            VibeMeet. All active login sessions will be immediately invalidated.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Deactivation Card */}
        <div className="p-5 rounded-lg border border-light-outline-variant bg-light-surface-container flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-charcoal-text font-title text-title-md">
              <PowerOff className="w-4 h-4 text-light-tertiary" aria-hidden="true" />
              <span>Deactivate Account</span>
            </div>
            <p className="text-body-sm text-light-on-surface-variant leading-relaxed">
              Deactivate your account and sign out immediately. Your profile will be hidden from
              discovery and event mixers, and sign-in is disabled until an administrator or support
              team reactivates your account.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => {
              setDeactivatePassword('');
              setDeactivateReason('');
              setDeactivateError('');
              setDeactivateOpen(true);
            }}
          >
            Deactivate My Account
          </Button>
        </div>

        {/* Deletion Card */}
        <div className="p-5 rounded-lg border border-light-error bg-light-error-container/40 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-light-error font-title text-title-md">
              <UserMinus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Permanent Account Deletion</span>
            </div>
            <p className="text-body-sm text-light-on-surface-variant leading-relaxed">
              Permanently erase your identity, bio, picture, and personal data. This action is
              irreversible and your account cannot be recovered.
            </p>
          </div>
          <Button
            type="button"
            variant="danger"
            className="w-full"
            onClick={() => {
              setDeletePassword('');
              setDeleteConfirmation('');
              setDeleteReason('');
              setDeleteError('');
              setDeleteOpen(true);
            }}
          >
            Delete Account Permanently
          </Button>
        </div>
      </div>

      {/* Deactivate Modal */}
      <Modal
        isOpen={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        title="Confirm Account Deactivation"
      >
        <form onSubmit={handleDeactivate} className="space-y-4">
          <p className="text-body-sm text-light-on-surface-variant">
            Please enter your password to deactivate your account. You will be logged out
            immediately, and self-reactivation is not available—you must contact support or an
            administrator to reactivate your account.
          </p>

          {deactivateError && (
            <div className="p-3 bg-light-error-container border border-light-error text-light-on-error-container rounded-md text-body-sm">
              {deactivateError}
            </div>
          )}

          <Input
            label="Current Password"
            type="password"
            required
            value={deactivatePassword}
            onChange={(e) => setDeactivatePassword(e.target.value)}
            placeholder="Enter your account password"
          />

          <Input
            label="Reason (Optional)"
            type="text"
            value={deactivateReason}
            onChange={(e) => setDeactivateReason(e.target.value)}
            placeholder="e.g., Taking a short break"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeactivateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="danger" size="sm" loading={deactivating}>
              Deactivate
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Modal */}
      <Modal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Permanently Delete Account"
      >
        <form onSubmit={handleDelete} className="space-y-4">
          <div className="p-3 bg-light-error-container border border-light-error text-light-on-error-container rounded-md text-body-sm flex gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-bold">Warning:</span> This is a permanent and irreversible
              action. All your profile information, photos, and preferences will be purged.
            </div>
          </div>

          {deleteError && (
            <div className="p-3 bg-light-error-container border border-light-error text-light-on-error-container rounded-md text-body-sm">
              {deleteError}
            </div>
          )}

          <Input
            label="Current Password"
            type="password"
            required
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            placeholder="Enter your account password"
          />

          <div>
            <label className="block mb-1.5 font-label text-label-md uppercase tracking-wider text-charcoal-text">
              Type &quot;DELETE&quot; to confirm
            </label>
            <input
              type="text"
              required
              value={deleteConfirmation}
              onChange={(e) => setDeleteConfirmation(e.target.value)}
              placeholder="DELETE"
              className="w-full px-3.5 py-2.5 text-body-md bg-light-surface-container border border-light-outline rounded text-charcoal-text placeholder:text-light-on-surface-variant focus:outline-none focus:ring-2 focus:ring-error-95 focus:border-light-error font-mono uppercase"
            />
          </div>

          <Input
            label="Reason for leaving (Optional)"
            type="text"
            value={deleteReason}
            onChange={(e) => setDeleteReason(e.target.value)}
            placeholder="Feedback to help us improve"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              loading={deleting}
              disabled={deleteConfirmation !== 'DELETE'}
            >
              Delete Permanently
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
