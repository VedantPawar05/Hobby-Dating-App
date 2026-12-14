'use client';

import React, { useState, useEffect } from 'react';
import { X, AlertCircle, ShieldAlert } from 'lucide-react';
import { EVENT_CATEGORIES } from '../../constants/categories.js';
import eventService from '../../services/event.service.js';
import Button from '../common/Button.js';

const CATEGORY_OPTIONS = EVENT_CATEGORIES.filter((c) => c !== 'All');

function toDateTimeLocal(value) {
  if (!value) return '';
  const date = new Date(value);
  if (isNaN(date.getTime())) return '';
  const tzOffsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - tzOffsetMs).toISOString().slice(0, 16);
}

export function EventFormModal({
  isOpen,
  initialEvent = null,
  mode = 'organizer',
  onSaved,
  onClose,
}) {
  const isEditing = Boolean(initialEvent?._id);
  const isPublishedEdit = isEditing && initialEvent?.status === 'published';
  const isAdminMode = mode === 'admin';

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: CATEGORY_OPTIONS[0],
    activityType: '',
    coverImage: '',
    city: '',
    address: '',
    startDateTime: '',
    endDateTime: '',
    capacity: 20,
    price: 0,
    status: 'draft',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (initialEvent) {
      const editableStatus = ['draft', 'pending'].includes(initialEvent.status)
        ? initialEvent.status
        : 'pending';
      setFormData({
        title: initialEvent.title || '',
        description: initialEvent.description || '',
        category: initialEvent.category || CATEGORY_OPTIONS[0],
        activityType: initialEvent.activityType || '',
        coverImage: initialEvent.coverImage || '',
        city: initialEvent.location?.city || '',
        address: initialEvent.location?.address || '',
        startDateTime: toDateTimeLocal(initialEvent.startDateTime),
        endDateTime: toDateTimeLocal(initialEvent.endDateTime),
        capacity: initialEvent.capacity ?? 20,
        price: initialEvent.price ?? 0,
        status: editableStatus,
      });
    } else {
      const tomorrowStart = new Date(Date.now() + 24 * 60 * 60 * 1000);
      tomorrowStart.setMinutes(0, 0, 0);
      const tomorrowEnd = new Date(tomorrowStart.getTime() + 2 * 60 * 60 * 1000);
      setFormData({
        title: '',
        description: '',
        category: CATEGORY_OPTIONS[0],
        activityType: '',
        coverImage: '',
        city: '',
        address: '',
        startDateTime: toDateTimeLocal(tomorrowStart),
        endDateTime: toDateTimeLocal(tomorrowEnd),
        capacity: 20,
        price: 0,
        status: 'pending',
      });
    }
    setError('');
  }, [isOpen, initialEvent]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const submitWithStatus = async (requestedStatus) => {
    setError('');

    const start = new Date(formData.startDateTime);
    const end = new Date(formData.endDateTime);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      setError('Please enter valid start and end dates.');
      return;
    }
    if (end <= start) {
      setError('End date and time must be after start date and time.');
      return;
    }

    const payload = {
      title: formData.title.trim(),
      description: formData.description.trim(),
      category: formData.category,
      activityType: formData.activityType.trim(),
      coverImage: formData.coverImage.trim() || null,
      location: {
        city: formData.city.trim(),
        address: formData.address.trim(),
      },
      startDateTime: start.toISOString(),
      endDateTime: end.toISOString(),
      capacity: Number(formData.capacity),
      price: Number(formData.price || 0),
      ...(requestedStatus ? { status: requestedStatus } : {}),
    };

    setSubmitting(true);
    try {
      const res = isEditing
        ? await eventService.updateEvent(initialEvent._id, payload)
        : await eventService.createEvent(payload);
      if (onSaved) {
        onSaved(res?.data?.event, isEditing);
      }
      onClose();
    } catch (err) {
      const firstValidation = err?.errors?.[0]?.message;
      setError(firstValidation || err.message || 'Unable to save event.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-text/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit Event' : 'Create New Event'}
    >
      <div className="bg-light-surface-container border border-light-outline-variant rounded-xl max-w-2xl w-full shadow-[0_16px_36px_-8px_rgba(23,35,31,0.18)] overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-light-outline-variant flex items-center justify-between shrink-0">
          <h2 className="font-title text-title-lg text-charcoal-text">
            {isEditing ? 'Edit Event' : 'Create New Event'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="p-1.5 rounded text-light-on-surface-variant hover:text-charcoal-text hover:bg-sage-secondary"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitWithStatus(
              isPublishedEdit ? null : formData.status === 'draft' ? 'draft' : 'pending'
            );
          }}
          className="p-6 space-y-4 overflow-y-auto"
        >
          {/* Admin Moderation Notice */}
          <div
            role="status"
            className="flex items-start gap-3 p-4 rounded-lg bg-tertiary-95 border border-warm-amber text-tertiary-20"
          >
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-body-sm">
              {isPublishedEdit ? (
                <>
                  <strong>Editing Published Event:</strong> Saving changes updates this live
                  event directly without reverting its approval status and notifies confirmed
                  attendees.
                </>
              ) : isAdminMode ? (
                <>
                  <strong>Moderation Workflow Preserved:</strong> New events start as draft or
                  pending review and can be published via Approve in the moderation queue.
                </>
              ) : (
                <>
                  <strong>Admin Moderation Required:</strong> Organizers cannot publish events
                  directly. Save as a draft or submit for admin approval before your event appears
                  in Explore Events.
                </>
              )}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-md bg-light-error-container border border-light-error text-light-on-error-container text-body-sm flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-charcoal-text">
              Event Title * (3–120 chars)
            </span>
            <input
              type="text"
              name="title"
              required
              minLength={3}
              maxLength={120}
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g., Sunset Coastal Trail Run & Tea"
              className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">Category *</span>
              <select
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">
                Activity Type (Optional)
              </span>
              <input
                type="text"
                name="activityType"
                maxLength={100}
                value={formData.activityType}
                onChange={handleChange}
                placeholder="e.g., Casual 5K Social Pace"
                className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-charcoal-text">
              Description * (10–2000 chars)
            </span>
            <textarea
              name="description"
              rows={3}
              required
              minLength={10}
              maxLength={2000}
              value={formData.description}
              onChange={handleChange}
              placeholder="Describe the meetup flow, skill level, and what to bring..."
              className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">City *</span>
              <input
                type="text"
                name="city"
                required
                minLength={2}
                maxLength={100}
                value={formData.city}
                onChange={handleChange}
                placeholder="Mumbai"
                className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">Meeting Address *</span>
              <input
                type="text"
                name="address"
                required
                minLength={3}
                maxLength={200}
                value={formData.address}
                onChange={handleChange}
                placeholder="Marine Drive Promenade"
                className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">
                Start Date &amp; Time *
              </span>
              <input
                type="datetime-local"
                name="startDateTime"
                required
                value={formData.startDateTime}
                onChange={handleChange}
                className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">
                End Date &amp; Time *
              </span>
              <input
                type="datetime-local"
                name="endDateTime"
                required
                value={formData.endDateTime}
                onChange={handleChange}
                className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">
                Capacity * (min {initialEvent?.bookedCount || 1})
              </span>
              <input
                type="number"
                name="capacity"
                required
                min={initialEvent?.bookedCount || 1}
                value={formData.capacity}
                onChange={handleChange}
                className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">
                Price (USD, 0 for Free)
              </span>
              <input
                type="number"
                name="price"
                min={0}
                step="0.01"
                value={formData.price}
                onChange={handleChange}
                className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-charcoal-text">
              Cover Image URL (Optional)
            </span>
            <input
              type="url"
              name="coverImage"
              value={formData.coverImage}
              onChange={handleChange}
              placeholder="https://example.com/cover.jpg"
              className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-light-outline-variant">
            <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            {isPublishedEdit ? (
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Save Changes
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  loading={submitting}
                  onClick={() => submitWithStatus('draft')}
                >
                  Save as Draft
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={submitting}
                  onClick={() => submitWithStatus('pending')}
                >
                  {isEditing ? 'Save & Submit for Approval' : 'Submit for Approval'}
                </Button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export default EventFormModal;
