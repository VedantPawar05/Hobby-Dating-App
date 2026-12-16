'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Shield,
  Lock,
  LogOut,
  Check,
  AlertCircle,
  KeyRound,
  ShieldCheck,
  Copy,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.js';
import { useToast } from '../../../context/ToastContext.js';
import userService from '../../../services/user.service.js';
import authService from '../../../services/auth.service.js';
import adminService from '../../../services/admin.service.js';
import ProfileForm from '../../../components/profile/ProfileForm.js';
import Card, { CardHeader, CardBody } from '../../../components/common/Card.js';
import Button from '../../../components/common/Button.js';
import Input from '../../../components/common/Input.js';
import LoadingState from '../../../components/common/LoadingState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import StatusBadge from '../../../components/admin/StatusBadge.js';
import { formatDate } from '../../../utils/formatters.js';

export default function AdminSettingsPage() {
  const router = useRouter();
  const { updateUser, updateSessionToken, logout } = useAuth();
  const { showSuccess } = useToast();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Password change form state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Administrator 2FA state
  const [twoFactorStatus, setTwoFactorStatus] = useState({
    loading: true,
    enabled: false,
    recoveryCodesRemaining: 0,
  });
  const [twoFactorNotice, setTwoFactorNotice] = useState({ type: '', message: '' });
  const [setupPassword, setSetupPassword] = useState('');
  const [setupPayload, setSetupPayload] = useState(null);
  const [verifyEnableCode, setVerifyEnableCode] = useState('');
  const [twoFactorBusy, setTwoFactorBusy] = useState(false);
  const [freshRecoveryCodes, setFreshRecoveryCodes] = useState([]);
  const [codesCopied, setCodesCopied] = useState(false);
  const [actionMode, setActionMode] = useState(null); // 'disable' | 'regenerate' | null
  const [actionPassword, setActionPassword] = useState('');
  const [actionCode, setActionCode] = useState('');

  const fetchTwoFactorStatus = useCallback(async () => {
    try {
      const res = await adminService.getTwoFactorStatus();
      setTwoFactorStatus({
        loading: false,
        enabled: Boolean(res?.data?.enabled),
        recoveryCodesRemaining: res?.data?.recoveryCodesRemaining ?? 0,
      });
    } catch {
      setTwoFactorStatus((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await userService.getProfile();
      setProfile(res?.data?.profile || null);
    } catch (err) {
      setError(err.message || 'Unable to load admin profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
    fetchTwoFactorStatus();
  }, [fetchProfile, fetchTwoFactorStatus]);

  const handleProfileUpdated = (updatedProfile) => {
    setProfile(updatedProfile);
    updateUser(updatedProfile);
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordSuccess('');
    setPasswordError('');

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setChangingPassword(true);
    try {
      await authService.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordSuccess('Password updated successfully.');
      showSuccess('Changes saved successfully!', { key: 'admin-password-save' });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      const firstValidationError = err?.errors?.[0]?.message;
      setPasswordError(firstValidationError || err.message || 'Failed to update password.');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const handleStartTwoFactorSetup = async (e) => {
    e.preventDefault();
    setTwoFactorNotice({ type: '', message: '' });
    if (!setupPassword) {
      setTwoFactorNotice({ type: 'error', message: 'Enter your current password to begin 2FA setup.' });
      return;
    }
    setTwoFactorBusy(true);
    try {
      const res = await adminService.setupTwoFactor(setupPassword);
      setSetupPayload(res?.data || null);
      setSetupPassword('');
      setVerifyEnableCode('');
      setFreshRecoveryCodes([]);
    } catch (err) {
      setTwoFactorNotice({ type: 'error', message: err.message || 'Unable to start 2FA setup.' });
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const handleEnableTwoFactor = async (e) => {
    e.preventDefault();
    setTwoFactorNotice({ type: '', message: '' });
    if (!verifyEnableCode.trim()) {
      setTwoFactorNotice({ type: 'error', message: 'Enter the 6-digit code from your authenticator app.' });
      return;
    }
    setTwoFactorBusy(true);
    try {
      const res = await adminService.enableTwoFactor(verifyEnableCode.trim());
      if (res?.data?.token) {
        updateSessionToken(res.data.token);
      }
      if (res?.data?.user) {
        setProfile(res.data.user);
        updateUser(res.data.user);
      }
      setSetupPayload(null);
      setVerifyEnableCode('');
      setFreshRecoveryCodes(res?.data?.recoveryCodes || []);
      setTwoFactorStatus({
        loading: false,
        enabled: true,
        recoveryCodesRemaining: res?.data?.recoveryCodesRemaining ?? 8,
      });
      setTwoFactorNotice({
        type: 'success',
        message: 'Two-factor authentication is now enabled. Store your recovery codes safely.',
      });
    } catch (err) {
      setTwoFactorNotice({ type: 'error', message: err.message || 'Invalid verification code.' });
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const handleConfirmTwoFactorAction = async (e) => {
    e.preventDefault();
    setTwoFactorNotice({ type: '', message: '' });
    if (!actionPassword || !actionCode.trim()) {
      setTwoFactorNotice({
        type: 'error',
        message: 'Both current password and a valid authenticator/recovery code are required.',
      });
      return;
    }

    setTwoFactorBusy(true);
    try {
      if (actionMode === 'disable') {
        const res = await adminService.disableTwoFactor({
          currentPassword: actionPassword,
          code: actionCode.trim(),
        });
        if (res?.data?.user) {
          setProfile(res.data.user);
          updateUser(res.data.user);
        }
        setTwoFactorStatus({ loading: false, enabled: false, recoveryCodesRemaining: 0 });
        setFreshRecoveryCodes([]);
        setActionMode(null);
        setTwoFactorNotice({ type: 'success', message: 'Two-factor authentication has been disabled.' });
      } else if (actionMode === 'regenerate') {
        const res = await adminService.regenerateRecoveryCodes({
          currentPassword: actionPassword,
          code: actionCode.trim(),
        });
        setFreshRecoveryCodes(res?.data?.recoveryCodes || []);
        setTwoFactorStatus((prev) => ({
          ...prev,
          recoveryCodesRemaining: res?.data?.recoveryCodesRemaining ?? 8,
        }));
        setActionMode(null);
        setTwoFactorNotice({
          type: 'success',
          message: 'New single-use recovery codes generated. Previous codes are invalidated.',
        });
      }
      setActionPassword('');
      setActionCode('');
    } catch (err) {
      setTwoFactorNotice({ type: 'error', message: err.message || 'Two-factor update failed.' });
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const handleCopyRecoveryCodes = async () => {
    if (!freshRecoveryCodes.length || typeof navigator === 'undefined') return;
    try {
      await navigator.clipboard.writeText(freshRecoveryCodes.join('\n'));
      setCodesCopied(true);
      setTimeout(() => setCodesCopied(false), 2500);
    } catch {
      setCodesCopied(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading admin settings..." />;
  }

  if (error || !profile) {
    return (
      <ErrorState
        title="Unable to load settings"
        message={error || 'Admin profile unavailable.'}
        onRetry={fetchProfile}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-primary-20">
          Admin Settings
        </h1>
        <p className="text-sm text-primary-30 mt-1">
          Manage your admin account profile, security password, and active session.
        </p>
      </div>

      {/* Authenticated Admin Overview */}
      <Card className="bg-light-surface-container border-light-outline-variant">
        <CardBody className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            {profile.profilePicture ? (
              <img
                src={profile.profilePicture}
                alt={profile.fullName || 'Admin'}
                className="w-14 h-14 rounded-2xl object-cover border border-light-outline-variant shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-deep-emerald text-light-on-primary font-bold text-xl flex items-center justify-center shrink-0">
                {profile.fullName?.charAt(0) || 'A'}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold text-primary-20">
                  {profile.fullName}
                </h2>
                <StatusBadge value={profile.role} />
                <StatusBadge value={profile.isActive !== false ? 'active' : 'suspended'} />
              </div>
              <p className="text-sm text-primary-30">{profile.email}</p>
              <p className="text-xs text-primary-40 mt-0.5">
                {profile.city || 'Location not set'} • Member since {formatDate(profile.createdAt)}
              </p>
            </div>
          </div>

          <Button
            variant="danger"
            size="sm"
            onClick={handleLogout}
            className="self-start sm:self-center"
          >
            <LogOut className="w-4 h-4 mr-1.5" />
            Sign Out
          </Button>
        </CardBody>
      </Card>

      {/* Permitted Profile Updates */}
      <Card className="bg-light-surface-container border-light-outline-variant">
        <CardHeader className="border-light-outline-variant/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-primary" />
            <h2 className="font-display text-base font-bold text-primary-20">
              Profile Information
            </h2>
          </div>
          <span className="text-xs text-primary-40">Email &amp; role are protected</span>
        </CardHeader>
        <CardBody>
          <ProfileForm initialProfile={profile} onProfileUpdated={handleProfileUpdated} />
        </CardBody>
      </Card>

      {/* Password Update */}
      <Card className="bg-light-surface-container border-light-outline-variant">
        <CardHeader className="border-light-outline-variant/60 flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-emerald-primary" />
          <h2 className="font-display text-base font-bold text-primary-20">Change Password</h2>
        </CardHeader>
        <CardBody>
          <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-lg">
            {passwordSuccess && (
              <div className="p-3.5 bg-primary-95 border border-emerald-primary/30 text-deep-emerald rounded-xl text-sm flex items-center">
                <Check className="w-4 h-4 mr-2 text-emerald-primary shrink-0" />
                {passwordSuccess}
              </div>
            )}

            {passwordError && (
              <div className="p-3.5 bg-light-error-container border border-light-error/30 text-light-on-error-container rounded-xl text-sm flex items-center">
                <AlertCircle className="w-4 h-4 mr-2 shrink-0" />
                {passwordError}
              </div>
            )}

            <Input
              label="Current Password"
              name="currentPassword"
              type="password"
              value={passwordForm.currentPassword}
              onChange={(e) => {
                setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }));
                setPasswordSuccess('');
                setPasswordError('');
              }}
              required
            />

            <Input
              label="New Password"
              name="newPassword"
              type="password"
              helperText="At least 8 characters with uppercase, lowercase, and a number."
              value={passwordForm.newPassword}
              onChange={(e) => {
                setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }));
                setPasswordSuccess('');
                setPasswordError('');
              }}
              required
            />

            <Input
              label="Confirm New Password"
              name="confirmPassword"
              type="password"
              value={passwordForm.confirmPassword}
              onChange={(e) => {
                setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }));
                setPasswordSuccess('');
                setPasswordError('');
              }}
              required
            />

            <div className="pt-1 flex items-center gap-3">
              <Button type="submit" variant="primary" size="md" loading={changingPassword}>
                <Lock className="w-4 h-4 mr-1.5" />
                Update Password
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      {/* Admin Two-Factor Authentication */}
      <Card className="bg-light-surface-container border-light-outline-variant">
        <CardHeader className="border-light-outline-variant/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-primary" />
            <h2 className="font-display text-base font-bold text-primary-20">
              Administrator Two-Factor Authentication (2FA)
            </h2>
          </div>
          {!twoFactorStatus.loading && (
            <StatusBadge value={twoFactorStatus.enabled ? 'active' : 'pending'} />
          )}
        </CardHeader>
        <CardBody className="space-y-4">
          <p className="text-sm text-primary-30">
            Protect administrator controls with time-based one-time passwords (TOTP) and single-use
            recovery codes. Sessions also lock automatically after 15 minutes of inactivity.
          </p>

          {twoFactorNotice.message && (
            <div
              className={`p-3.5 rounded-xl text-sm flex items-center ${
                twoFactorNotice.type === 'success'
                  ? 'bg-primary-95 border border-emerald-primary/30 text-deep-emerald'
                  : 'bg-light-error-container border border-light-error/30 text-light-on-error-container'
              }`}
            >
              {twoFactorNotice.type === 'success' ? (
                <Check className="w-4 h-4 mr-2 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 mr-2 shrink-0" />
              )}
              <span>{twoFactorNotice.message}</span>
            </div>
          )}

          {freshRecoveryCodes.length > 0 && (
            <div className="rounded-xl border border-warm-amber/60 bg-tertiary-95/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-tertiary-20">
                    Save Your Single-Use Recovery Codes
                  </p>
                  <p className="text-xs text-tertiary-20/90">
                    Each code can only be used once and will not be displayed again after you leave
                    this page.
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={handleCopyRecoveryCodes}>
                  <Copy className="w-3.5 h-3.5 mr-1.5" />
                  {codesCopied ? 'Copied' : 'Copy Codes'}
                </Button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {freshRecoveryCodes.map((code) => (
                  <code
                    key={code}
                    className="rounded-lg bg-white border border-light-outline-variant px-2.5 py-1.5 text-center font-mono text-xs font-semibold text-charcoal-text"
                  >
                    {code}
                  </code>
                ))}
              </div>
            </div>
          )}

          {twoFactorStatus.loading ? (
            <p className="text-xs text-primary-40">Loading two-factor security status...</p>
          ) : !twoFactorStatus.enabled ? (
            !setupPayload ? (
              <form onSubmit={handleStartTwoFactorSetup} className="space-y-4 max-w-lg">
                <Input
                  label="Confirm Current Password to Set Up 2FA"
                  name="twoFactorSetupPassword"
                  type="password"
                  value={setupPassword}
                  onChange={(e) => setSetupPassword(e.target.value)}
                  required
                />
                <Button type="submit" variant="primary" size="md" loading={twoFactorBusy}>
                  <ShieldCheck className="w-4 h-4 mr-1.5" />
                  Begin 2FA Setup
                </Button>
              </form>
            ) : (
              <form onSubmit={handleEnableTwoFactor} className="space-y-4 max-w-xl">
                <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4 items-center bg-light-surface border border-light-outline-variant rounded-xl p-4">
                  {setupPayload.qrCodeDataUrl && (
                    <img
                      src={setupPayload.qrCodeDataUrl}
                      alt="Scan QR code with authenticator app"
                      className="w-40 h-40 rounded-lg border border-light-outline-variant bg-white p-1.5 mx-auto"
                    />
                  )}
                  <div className="space-y-2 text-xs text-primary-30 min-w-0">
                    <p className="font-bold text-sm text-primary-20">
                      1. Scan with Authenticator App
                    </p>
                    <p>
                      Scan this QR code using Google Authenticator, Authy, 1Password, or any TOTP
                      app, or enter the setup key manually:
                    </p>
                    <code className="block rounded-lg bg-white border border-light-outline-variant px-3 py-2 font-mono text-xs text-charcoal-text break-all">
                      {setupPayload.manualEntryKey}
                    </code>
                  </div>
                </div>

                <Input
                  label="2. Enter 6-Digit Verification Code"
                  name="verifyEnableCode"
                  type="text"
                  placeholder="123456"
                  value={verifyEnableCode}
                  onChange={(e) => setVerifyEnableCode(e.target.value)}
                  required
                />

                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" variant="primary" size="md" loading={twoFactorBusy}>
                    Verify &amp; Enable 2FA
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    disabled={twoFactorBusy}
                    onClick={() => {
                      setSetupPayload(null);
                      setVerifyEnableCode('');
                    }}
                  >
                    Cancel Setup
                  </Button>
                </div>
              </form>
            )
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-light-surface border border-light-outline-variant px-4 py-3 text-sm">
                <div>
                  <p className="font-semibold text-primary-20">Authenticator App Active</p>
                  <p className="text-xs text-primary-40">
                    Remaining unused recovery codes: {twoFactorStatus.recoveryCodesRemaining}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setActionMode(actionMode === 'regenerate' ? null : 'regenerate');
                      setActionPassword('');
                      setActionCode('');
                      setTwoFactorNotice({ type: '', message: '' });
                    }}
                  >
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                    Regenerate Recovery Codes
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      setActionMode(actionMode === 'disable' ? null : 'disable');
                      setActionPassword('');
                      setActionCode('');
                      setTwoFactorNotice({ type: '', message: '' });
                    }}
                  >
                    Disable 2FA
                  </Button>
                </div>
              </div>

              {actionMode && (
                <form
                  onSubmit={handleConfirmTwoFactorAction}
                  className="space-y-4 max-w-lg rounded-xl border border-light-outline-variant bg-light-surface p-4"
                >
                  <p className="text-sm font-bold text-primary-20">
                    {actionMode === 'disable'
                      ? 'Confirm Disabling Two-Factor Authentication'
                      : 'Generate Fresh Recovery Codes'}
                  </p>
                  <Input
                    label="Current Password"
                    name="twoFactorActionPassword"
                    type="password"
                    value={actionPassword}
                    onChange={(e) => setActionPassword(e.target.value)}
                    required
                  />
                  <Input
                    label={
                      actionMode === 'disable'
                        ? 'Current 6-Digit Code or Recovery Code'
                        : 'Current 6-Digit Authenticator Code'
                    }
                    name="twoFactorActionCode"
                    type="text"
                    placeholder="123456"
                    value={actionCode}
                    onChange={(e) => setActionCode(e.target.value)}
                    required
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      type="submit"
                      variant={actionMode === 'disable' ? 'danger' : 'primary'}
                      size="sm"
                      loading={twoFactorBusy}
                    >
                      {actionMode === 'disable' ? 'Confirm Disable' : 'Generate New Codes'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={twoFactorBusy}
                      onClick={() => setActionMode(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
