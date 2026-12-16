'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2, ImageOff } from 'lucide-react';
import { userService } from '../../services/user.service.js';
import { useToast } from '../../context/ToastContext.js';

export const ALLOWED_UPLOAD_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_UPLOAD_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validates selected image type & size strictly against backend requirements.
 */
export function validateSelectedImage(file) {
  if (!file) return 'No file selected.';
  const mime = String(file.type || '').toLowerCase();
  if (!ALLOWED_UPLOAD_IMAGE_TYPES.includes(mime)) {
    return 'Please select a valid JPEG, PNG, or WebP image.';
  }
  if (file.size === 0) {
    return 'Selected file is empty.';
  }
  if (file.size > MAX_UPLOAD_IMAGE_BYTES) {
    return 'File exceeds 5MB or unsupported format. Choose a JPEG, PNG, or WebP under 5 MB.';
  }
  return null;
}

/**
 * Reusable profile photo upload control supporting:
 * - Instant upload mode (authenticated profile edit -> POST /api/users/profile/photo)
 * - Deferred mode (registration -> validates & previews local file, emits File via onFileSelected)
 */
export function ProfilePhotoUpload({
  currentImageUrl = null,
  mode = 'immediate', // 'immediate' | 'deferred'
  onUploaded,
  onRemoved,
  onFileSelected,
  label = 'Profile Photo (Optional, JPEG/PNG/WebP up to 5 MB)',
}) {
  const { showSuccess } = useToast();
  const inputRef = useRef(null);
  const [previewUrl, setPreviewUrl] = useState(currentImageUrl || null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [lastFailedFile, setLastFailedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(currentImageUrl || null);
    }
  }, [currentImageUrl, selectedFile]);

  // Clean up object URLs on unmount / change
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const performImmediateUpload = async (file) => {
    setUploading(true);
    setProgress(15);
    setError('');
    setSuccessMsg('');
    setLastFailedFile(null);

    try {
      const response = await userService.uploadProfilePhoto(file, (pct) => {
        setProgress(pct);
      });

      const uploadedUrl = response?.data?.upload?.url || response?.data?.profile?.profilePicture;
      if (uploadedUrl && response?.data?.profile) {
        setSelectedFile(null);
        setPreviewUrl(uploadedUrl);
        setSuccessMsg('Profile photo updated!');
        showSuccess('Profile photo updated!', { key: 'profile-photo' });
        if (onUploaded) {
          onUploaded(response.data.profile, uploadedUrl);
        }
      }
    } catch (err) {
      setLastFailedFile(file);
      setSelectedFile(null);
      setPreviewUrl(currentImageUrl || null);
      setError(err?.message || 'Photo upload failed. Please try again or continue without one for now.');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setSuccessMsg('');
    setLastFailedFile(null);

    const validationError = validateSelectedImage(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(objectUrl);

    if (mode === 'deferred') {
      if (onFileSelected) onFileSelected(file);
      return;
    }

    await performImmediateUpload(file);
  };

  const handleRemove = async () => {
    setError('');
    setSuccessMsg('');
    setLastFailedFile(null);

    if (mode === 'deferred' || (!currentImageUrl && selectedFile)) {
      setSelectedFile(null);
      setPreviewUrl(null);
      if (onFileSelected) onFileSelected(null);
      if (onRemoved) onRemoved();
      return;
    }

    setUploading(true);
    try {
      const response = await userService.updateProfile({ profilePicture: null });
      if (response?.data?.profile) {
        setSelectedFile(null);
        setPreviewUrl(null);
        setSuccessMsg('Profile photo removed.');
        showSuccess('Changes saved successfully!', { key: 'profile-photo' });
        if (onRemoved) {
          onRemoved(response.data.profile);
        }
      }
    } catch (err) {
      setError(err?.message || 'Could not remove photo.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="font-label text-label-md text-charcoal-text">{label}</span>

      <div className="flex items-center gap-3 sm:gap-4 p-3 sm:p-4 rounded-lg border border-dashed border-light-outline bg-light-surface">
        {/* Circular Preview Matching Stitch */}
        <div className="relative w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-sage-secondary border border-light-outline-variant flex items-center justify-center overflow-hidden shrink-0">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Profile photo preview"
              className="w-full h-full object-cover"
            />
          ) : (
            <Camera className="w-5 h-5 sm:w-6 sm:h-6 text-deep-emerald" aria-hidden="true" />
          )}

          {uploading && (
            <div className="absolute inset-0 bg-charcoal-text/55 flex flex-col items-center justify-center text-white text-[11px] font-semibold">
              <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
              {progress > 0 && <span className="mt-0.5">{progress}%</span>}
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              disabled={uploading}
              className="hidden"
              aria-label="Choose profile photo file"
            />

            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="px-3.5 py-2 rounded-md bg-light-surface-container border border-light-outline text-charcoal-text font-label text-label-md hover:bg-sage-secondary transition-colors disabled:opacity-45"
            >
              {previewUrl ? 'Change Photo' : 'Upload Photo'}
            </button>

            {previewUrl && (
              <button
                type="button"
                disabled={uploading}
                onClick={handleRemove}
                className="px-3 py-2 rounded-md text-light-error hover:bg-light-error-container font-label text-label-md transition-colors disabled:opacity-45"
              >
                Remove
              </button>
            )}
          </div>

          {mode === 'deferred' && selectedFile && (
            <p className="font-body text-body-sm text-deep-emerald truncate">
              Selected: {selectedFile.name}
            </p>
          )}

          {uploading && progress > 0 && (
            <div className="w-full max-w-xs h-1.5 bg-neutral-90 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-primary transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg bg-light-surface-container border border-warm-amber p-3 flex flex-col gap-2"
        >
          <div className="flex items-start gap-2.5">
            <ImageOff className="w-4 h-4 text-tertiary-20 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-body-sm text-charcoal-text">{error}</p>
          </div>
          {lastFailedFile && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => performImmediateUpload(lastFailedFile)}
                className="px-3 py-1.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-deep-emerald"
              >
                Retry Upload
              </button>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setLastFailedFile(null);
                }}
                className="px-3 py-1.5 rounded-md border border-light-outline text-charcoal-text font-label text-label-sm hover:bg-sage-secondary"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      )}

      {successMsg && !error && (
        <p className="text-body-sm font-medium text-deep-emerald flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-primary shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </p>
      )}
    </div>
  );
}

export default ProfilePhotoUpload;
