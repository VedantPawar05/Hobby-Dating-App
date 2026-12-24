'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Bell, CheckCircle2, Lock, Trash2 } from 'lucide-react';
import Modal from '../common/Modal.js';
import Button from '../common/Button.js';
import CityAutocomplete from '../common/CityAutocomplete.js';
import { useAuth } from '../../context/AuthContext.js';
import notificationService from '../../services/notification.service.js';
import { EVENT_CATEGORIES } from '../../constants/categories.js';
import { SUPPORTED_CITIES, resolveSupportedCity } from '../../utils/city.js';
import { extractApiFieldErrors } from '../../utils/authValidation.js';

const CATEGORY_CHOICES = EVENT_CATEGORIES.filter((c) => c !== 'All');

export function WaitlistNotifyModal({
  isOpen,
  onClose,
  initialCity = '',
  initialCategory = '',
}) {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const submittingRef = useRef(false);

  const [city, setCity] = useState('');
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [cityError, setCityError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [subscriptions, setSubscriptions] = useState([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    const defaultCity = resolveSupportedCity(initialCity || user?.city || '') || '';
    setCity(defaultCity);
    setSelectedCategories(
      initialCategory && CATEGORY_CHOICES.includes(initialCategory) ? [initialCategory] : []
    );
    setConsent(false);
    setError('');
    setCityError('');
    setSuccessMessage('');

    if (isAuthenticated) {
      setLoadingSubs(true);
      notificationService
        .getWaitlistSubscriptions()
        .then((res) => {
          setSubscriptions(res?.data?.subscriptions || []);
        })
        .catch(() => {
          setSubscriptions([]);
        })
        .finally(() => setLoadingSubs(false));
    }
  }, [isOpen, initialCity, initialCategory, user?.city, isAuthenticated]);

  const toggleCategory = (cat) => {
    setSelectedCategories((prev) => {
      if (prev.includes(cat)) return prev.filter((c) => c !== cat);
      if (prev.length >= 10) return prev;
      return [...prev, cat];
    });
    if (error) setError('');
  };

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (submitting || submittingRef.current) return;

    setError('');
    setSuccessMessage('');

    const canonicalCity = resolveSupportedCity(city);
    if (!canonicalCity) {
      setCityError('Please select a valid city.');
      setError('Please select a valid city.');
      return;
    }
    setCityError('');

    if (!consent) {
      setError('Please confirm notification consent before subscribing.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await notificationService.subscribeWaitlist({
        city: canonicalCity,
        categories: selectedCategories,
        consent: true,
      });

      const created = res?.data?.subscription;
      if (!res?.success || !created) {
        throw new Error(res?.message || 'Unable to save waitlist alert.');
      }

      setSubscriptions((prev) => {
        const filtered = prev.filter((s) => s._id !== created._id && s.city !== created.city);
        return [created, ...filtered];
      });
      setSuccessMessage(
        res?.message ||
          `You will be notified when matching events are published in ${created.city}.`
      );
    } catch (err) {
      const parsed = extractApiFieldErrors(err, 'Unable to save waitlist alert.');
      if (parsed.fieldErrors.city) {
        setCityError(parsed.fieldErrors.city);
      }
      setError(parsed.bannerMessage);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleUnsubscribe = async (subId) => {
    if (!subId || removingId) return;
    setRemovingId(subId);
    setError('');
    setSuccessMessage('');
    try {
      await notificationService.unsubscribeWaitlist(subId);
      setSubscriptions((prev) => prev.filter((s) => s._id !== subId));
    } catch (err) {
      setError(err?.message || 'Unable to remove waitlist alert.');
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Notify Me About Upcoming Events">
      {!isAuthenticated ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 text-sm text-[#123524]/80 leading-relaxed">
            <Lock className="w-4 h-4 text-[#123524] shrink-0 mt-1" aria-hidden="true" />
            <p>
              Log in or create a free VibeMeet account to subscribe to alerts for upcoming events in
              your city and favorite activity categories.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                router.push('/login?redirect=%2Fevents');
              }}
              className="flex-1 py-3 px-5 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-xs font-bold transition-colors cursor-pointer"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                router.push('/register');
              }}
              className="flex-1 py-3 px-5 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-xs font-semibold transition-colors cursor-pointer"
            >
              Join Free
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {successMessage && (
            <div
              role="status"
              className="p-3.5 rounded-2xl bg-[#C6E9D1] text-[#123524] text-xs font-semibold flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{successMessage}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-[#FEE2E2] text-[#991B1B] text-xs font-semibold flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubscribe} noValidate className="space-y-4">
            <CityAutocomplete
              value={city}
              onChange={(val) => {
                setCity(val);
                if (cityError) setCityError('');
                if (error) setError('');
              }}
              onBlur={(val) => {
                setCityError(resolveSupportedCity(val) ? '' : 'Please select a valid city.');
              }}
              cities={SUPPORTED_CITIES}
              error={cityError}
              disabled={submitting}
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#123524]">
                  Activity Interests (Optional)
                </span>
                <span className="text-[11px] text-[#123524]/60">
                  {selectedCategories.length === 0
                    ? 'All categories'
                    : `${selectedCategories.length} selected`}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_CHOICES.map((cat) => {
                  const active = selectedCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      disabled={submitting}
                      onClick={() => toggleCategory(cat)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#123524] text-[#F8F5EE] border-[#123524]'
                          : 'bg-[#F8F5EE] text-[#123524] border-[#123524]/15 hover:bg-[#C6E9D1]/50'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#123524]/85 cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                disabled={submitting}
                onChange={(e) => {
                  setConsent(e.target.checked);
                  if (error) setError('');
                }}
                className="mt-0.5 h-4 w-4 rounded border-[#123524]/30 text-[#123524] focus:ring-[#123524]"
              />
              <span>
                Notify me in VibeMeet Alerts when matching upcoming events are published in this
                city.
              </span>
            </label>

            <Button type="submit" variant="lime" size="md" loading={submitting} className="w-full">
              <Bell className="w-4 h-4 mr-1.5" aria-hidden="true" />
              {submitting ? 'Saving Alert...' : 'Notify Me'}
            </Button>
          </form>

          {!loadingSubs && subscriptions.length > 0 && (
            <div className="pt-4 border-t border-[#123524]/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#123524]">
                  Your Active Alerts ({subscriptions.length})
                </p>
                <Link
                  href="/notifications"
                  onClick={onClose}
                  className="text-[11px] font-semibold text-[#123524] underline underline-offset-4"
                >
                  Manage in Alerts
                </Link>
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {subscriptions.map((sub) => (
                  <div
                    key={sub._id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-[#F8F5EE] border border-[#123524]/10 px-3.5 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#123524] truncate">{sub.city}</p>
                      <p className="text-[11px] text-[#123524]/65 truncate">
                        {sub.categories?.length > 0
                          ? sub.categories.join(', ')
                          : 'All activity categories'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={removingId === sub._id}
                      onClick={() => handleUnsubscribe(sub._id)}
                      aria-label={`Unsubscribe from ${sub.city} alerts`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#123524]/15 text-[#991B1B] hover:bg-[#FEE2E2] text-[11px] font-semibold shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      <span>{removingId === sub._id ? 'Removing...' : 'Unsubscribe'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

export default WaitlistNotifyModal;
