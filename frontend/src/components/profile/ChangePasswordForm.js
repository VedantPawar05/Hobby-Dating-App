'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, CheckCircle2, AlertCircle, KeyRound, LogIn } from 'lucide-react';
import authService from '../../services/auth.service.js';
import { useAuth } from '../../context/AuthContext.js';
import { useToast } from '../../context/ToastContext.js';
import Input from '../common/Input.js';
import Button from '../common/Button.js';

const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;

export default function ChangePasswordForm() {
  const router = useRouter();
  const { logout } = useAuth();
  const { showSuccess } = useToast();

  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const validateForm = () => {
    const errors = {};

    if (!form.currentPassword) {
      errors.currentPassword = 'Current password is required.';
    }

    if (!form.newPassword) {
      errors.newPassword = 'New password is required.';
    } else if (form.newPassword.length < 8) {
      errors.newPassword = 'Password must be at least 8 characters.';
    } else if (form.newPassword.length > 128) {
      errors.newPassword = 'Password cannot exceed 128 characters.';
    } else if (!PASSWORD_COMPLEXITY_REGEX.test(form.newPassword)) {
      errors.newPassword =
        'Password must contain at least one uppercase letter, one lowercase letter, and one number.';
    } else if (form.currentPassword && form.newPassword === form.currentPassword) {
      errors.newPassword = 'New password must be different from your current password.';
    }

    if (!form.confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password.';
    } else if (form.newPassword !== form.confirmPassword) {
      errors.confirmPassword = 'New password and confirmation do not match.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleFieldChange = (field) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    setSuccessMessage('');
    setErrorMessage('');
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setSuccessMessage('');
    setErrorMessage('');

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);
    try {
      const res = await authService.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });

      setForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      setFieldErrors({});
      setSuccessMessage(
        res?.message || 'Password updated successfully. Please log in again.'
      );
      showSuccess('Changes saved successfully!', { key: 'password-save' });
    } catch (err) {
      const firstValidationError = err?.errors?.[0]?.message;
      setErrorMessage(
        firstValidationError || err?.message || 'Failed to update password. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignInAgain = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <div className="flex flex-col gap-5 max-w-lg">
      <div>
        <div className="flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-emerald-primary" aria-hidden="true" />
          <h1 className="font-headline text-headline-sm sm:text-headline-md text-charcoal-text">
            Change Password
          </h1>
        </div>
        <p className="text-body-sm sm:text-body-md text-light-on-surface-variant mt-1">
          Update your VibeMeet password. For your security, changing your password signs out
          existing sessions.
        </p>
      </div>

      {successMessage && (
        <div
          role="status"
          className="p-4 rounded-lg bg-primary-95 border border-emerald-primary/40 text-deep-emerald flex flex-col gap-3"
        >
          <div className="flex items-start gap-2.5 text-body-sm">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{successMessage}</span>
          </div>
          <div>
            <Button type="button" variant="primary" size="sm" onClick={handleSignInAgain}>
              <LogIn className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
              Sign In Again
            </Button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-light-error-container border border-light-error/40 text-light-on-error-container text-body-sm flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <Input
          label="Current Password"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          value={form.currentPassword}
          onChange={handleFieldChange('currentPassword')}
          error={fieldErrors.currentPassword}
          disabled={submitting}
          required
        />

        <Input
          label="New Password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          helperText="8–128 characters with at least one uppercase letter, one lowercase letter, and one number."
          value={form.newPassword}
          onChange={handleFieldChange('newPassword')}
          error={fieldErrors.newPassword}
          disabled={submitting}
          required
        />

        <Input
          label="Confirm New Password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={handleFieldChange('confirmPassword')}
          error={fieldErrors.confirmPassword}
          disabled={submitting}
          required
        />

        <div className="pt-1 flex items-center gap-3">
          <Button type="submit" variant="primary" size="md" loading={submitting}>
            <Lock className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Update Password
          </Button>
        </div>
      </form>
    </div>
  );
}
