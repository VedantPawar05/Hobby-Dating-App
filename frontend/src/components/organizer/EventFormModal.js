'use client';

import React, { useState, useEffect } from 'react';
import { X, AlertCircle, ShieldAlert } from 'lucide-react';
import { EVENT_CATEGORIES } from '../../constants/categories.js';
import eventService from '../../services/event.service.js';
import Button from '../common/Button.js';
import { normalizeCityDisplay, SUPPORTED_CITIES, resolveSupportedCity } from '../../utils/city.js';
import CityAutocomplete from '../common/CityAutocomplete.js';

const CATEGORY_OPTIONS = EVENT_CATEGORIES.filter((c) => c !== 'All');

function toDateTimeLocal(value) {
  if (!value) return '';
  const date = new Date(value);
  if (isNaN(date.getTime())) return '';
  const tzOffsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - tzOffsetMs).toISOString().slice(0, 16);
}

function validateEventDateFields(startDateTime, endDateTime, now = new Date()) {
  const errors = { startDateTime: '', endDateTime: '' };
  const startRaw = String(startDateTime || '').trim();
  const endRaw = String(endDateTime || '').trim();

  if (!startRaw) {
    errors.startDateTime = 'Event start date and time is required.';
  }
  if (!endRaw) {
    errors.endDateTime = 'Event end date and time is required.';
  }

  const start = startRaw ? new Date(startRaw) : null;
  const end = endRaw ? new Date(endRaw) : null;

  if (startRaw && (!start || isNaN(start.getTime()))) {
    errors.startDateTime = 'Please enter a valid start date and time.';
  } else if (start && start.getTime() <= now.getTime()) {
    errors.startDateTime = 'Event start date and time must be in the future.';
  }

  if (endRaw && (!end || isNaN(end.getTime()))) {
    errors.endDateTime = 'Please enter a valid end date and time.';
  } else if (start && !isNaN(start.getTime()) && end && end.getTime() <= start.getTime()) {
    errors.endDateTime = 'Event end date and time must be after the start date and time.';
  }

  return errors;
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
  const [cityError, setCityError] = useState('');
  const [supportedCities, setSupportedCities] = useState(SUPPORTED_CITIES);
  const [dateErrors, setDateErrors] = useState({ startDateTime: '', endDateTime: '' });
  const [minDateTime, setMinDateTime] = useState(() => toDateTimeLocal(new Date()));

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    eventService
      .getSupportedCities()
      .then((res) => {
        const list = res?.data?.cities;
        if (active && Array.isArray(list) && list.length > 0) {
          setSupportedCities(list);
        }
      })
      .catch(() => {
        // Keep built-in SUPPORTED_CITIES fallback when offline or unauthenticated
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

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
    setCityError('');
    setDateErrors({ startDateTime: '', endDateTime: '' });
    setMinDateTime(toDateTimeLocal(new Date()));
  }, [isOpen, initialEvent]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    const nextFormData = { ...formData, [name]: value };
    setFormData(nextFormData);
    if (error) setError('');
    if (name === 'startDateTime' || name === 'endDateTime') {
      setDateErrors(
        validateEventDateFields(nextFormData.startDateTime, nextFormData.endDateTime)
      );
    }
  };

  const handleCityChange = (nextCity) => {
    setFormData((prev) => ({ ...prev, city: nextCity }));
    if (error) setError('');
    if (cityError) {
      setCityError(resolveSupportedCity(nextCity, supportedCities) ? '' : 'Please select a valid city.');
    }
  };

  const handleCityBlur = (currentValue) => {
    const valid = resolveSupportedCity(currentValue, supportedCities);
    setCityError(valid ? '' : 'Please select a valid city.');
  };

  const submitWithStatus = async (requestedStatus) => {
    if (submitting) return;
    setError('');

    const resolvedCity = resolveSupportedCity(formData.city, supportedCities);
    if (!resolvedCity) {
      setCityError('Please select a valid city.');
      setError('Please select a valid city.');
      return;
    }
    setCityError('');

    const nextDateErrors = validateEventDateFields(
      formData.startDateTime,
      formData.endDateTime
    );
    setDateErrors(nextDateErrors);
    if (nextDateErrors.startDateTime || nextDateErrors.endDateTime) {
      setError(
        nextDateErrors.startDateTime ||
          nextDateErrors.endDateTime ||
          'Please enter valid future start and end dates.'
      );
      return;
    }

    const start = new Date(formData.startDateTime);
    const end = new Date(formData.endDateTime);

    const payload = {
      title: formData.title.trim(),
      description: formData.description.trim(),
      category: formData.category,
      activityType: formData.activityType.trim(),
      coverImage: formData.coverImage.trim() || null,
      location: {
        city: resolvedCity || normalizeCityDisplay(formData.city),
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
      if (Array.isArray(err?.errors)) {
        const nextDateErrs = { startDateTime: '', endDateTime: '' };
        for (const item of err.errors) {
          if (item?.field === 'startDateTime' || item?.field === 'endDateTime') {
            nextDateErrs[item.field] = item.message;
          }
          if (item?.field === 'location.city' || item?.field === 'city') {
            setCityError(item.message);
          }
        }
        if (nextDateErrs.startDateTime || nextDateErrs.endDateTime) {
          setDateErrors(nextDateErrs);
        }
      }
      const firstValidation = err?.errors?.[0]?.message;
      setError(firstValidation || err.message || 'Unable to save event.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D261A]/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit Event' : 'Create New Event'}
    >
      <div className="bg-white border border-[#123524]/15 rounded-[28px] max-w-2xl w-full shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 bg-[#123524] text-[#F8F5EE] flex items-center justify-between shrink-0">
          <h2 className="font-display text-lg font-bold">
            {isEditing ? 'Edit Event' : 'Create New Event'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="p-1.5 rounded-full text-[#F8F5EE]/80 hover:bg-white/10 cursor-pointer"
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
          <div
            role="status"
            className="flex items-start gap-3 p-4 rounded-2xl bg-[#FDE69A] text-[#123524] text-xs"
          >
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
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
              className="p-3.5 rounded-2xl bg-[#FEE2E2] text-[#991B1B] text-xs font-semibold flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#123524]">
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
              className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">Category *</span>
              <select
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">
                Activity Type (Optional)
              </span>
              <input
                type="text"
                name="activityType"
                maxLength={100}
                value={formData.activityType}
                onChange={handleChange}
                placeholder="e.g., Casual 5K Social Pace"
                className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#123524]">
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
              className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <CityAutocomplete
              value={formData.city}
              onChange={handleCityChange}
              onBlur={handleCityBlur}
              cities={supportedCities}
              error={cityError}
              disabled={submitting}
            />

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">Meeting Address *</span>
              <input
                type="text"
                name="address"
                required
                minLength={3}
                maxLength={200}
                value={formData.address}
                onChange={handleChange}
                placeholder="e.g., Marine Drive Promenade, Cubbon Park Bandstand"
                className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">Start Date &amp; Time *</span>
              <input
                type="datetime-local"
                name="startDateTime"
                required
                min={minDateTime}
                value={formData.startDateTime}
                onChange={handleChange}
                aria-invalid={Boolean(dateErrors.startDateTime)}
                className={`rounded-2xl border bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] focus:outline-none focus:ring-2 ${
                  dateErrors.startDateTime
                    ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                    : 'border-[#123524]/15 focus:ring-[#123524]'
                }`}
              />
              {dateErrors.startDateTime && (
                <span role="alert" className="text-xs font-medium text-[#BA1A1A]">
                  {dateErrors.startDateTime}
                </span>
              )}
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">End Date &amp; Time *</span>
              <input
                type="datetime-local"
                name="endDateTime"
                required
                min={formData.startDateTime || minDateTime}
                value={formData.endDateTime}
                onChange={handleChange}
                aria-invalid={Boolean(dateErrors.endDateTime)}
                className={`rounded-2xl border bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] focus:outline-none focus:ring-2 ${
                  dateErrors.endDateTime
                    ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                    : 'border-[#123524]/15 focus:ring-[#123524]'
                }`}
              />
              {dateErrors.endDateTime && (
                <span role="alert" className="text-xs font-medium text-[#BA1A1A]">
                  {dateErrors.endDateTime}
                </span>
              )}
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">
                Capacity * (min {initialEvent?.bookedCount || 1})
              </span>
              <input
                type="number"
                name="capacity"
                required
                min={initialEvent?.bookedCount || 1}
                value={formData.capacity}
                onChange={handleChange}
                className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">
                Price (INR, 0 for Free)
              </span>
              <input
                type="number"
                name="price"
                min={0}
                step="1"
                value={formData.price}
                onChange={handleChange}
                className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#123524]">Cover Image URL (Optional)</span>
            <input
              type="url"
              name="coverImage"
              value={formData.coverImage}
              onChange={handleChange}
              placeholder="https://... (optional event cover image URL)"
              className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
            />
          </label>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-[#123524]/10">
            <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            {isPublishedEdit ? (
              <Button type="submit" variant="lime" size="sm" loading={submitting}>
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
                  variant="lime"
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
