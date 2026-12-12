'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Camera,
  CameraOff,
  CheckCircle2,
  AlertCircle,
  Users,
  Flag,
  ScanLine,
  Search,
  ShieldAlert,
} from 'lucide-react';
import ProtectedRoute from '../../../../../components/auth/ProtectedRoute.js';
import { useAuth } from '../../../../../context/AuthContext.js';
import eventService from '../../../../../services/event.service.js';
import Button from '../../../../../components/common/Button.js';
import LoadingState from '../../../../../components/common/LoadingState.js';
import ErrorState from '../../../../../components/common/ErrorState.js';
import EmptyState from '../../../../../components/common/EmptyState.js';
import StatusBadge from '../../../../../components/admin/StatusBadge.js';
import PaginationBar from '../../../../../components/admin/PaginationBar.js';
import ReportModal from '../../../../../components/common/ReportModal.js';
import { formatDateTime } from '../../../../../utils/formatters.js';

function OrganizerEventManageContent() {
  const { eventId } = useParams();
  const { user } = useAuth();
  const isAuthorized = user?.role === 'organizer' || user?.role === 'admin';

  const [event, setEvent] = useState(null);
  const [attendees, setAttendees] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [attendeeSearch, setAttendeeSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [manualInput, setManualInput] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);
  const [scanFeedback, setScanFeedback] = useState({ type: '', title: '', message: '' });
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraNotice, setCameraNotice] = useState('');
  const [reportTarget, setReportTarget] = useState(null);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanLoopRef = useRef(null);
  const processingCodeRef = useRef(false);

  const loadData = useCallback(async () => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [eventRes, attendeesRes] = await Promise.all([
        eventService.getEventById(eventId),
        eventService.getEventAttendees(eventId, { page, limit: 20 }),
      ]);
      setEvent(eventRes?.data?.event || null);
      setAttendees(attendeesRes?.data?.attendees || []);
      if (attendeesRes?.data?.pagination) {
        setPagination(attendeesRes.data.pagination);
      }
    } catch (err) {
      setError(err.message || 'Unable to load event attendees or permissions.');
    } finally {
      setLoading(false);
    }
  }, [eventId, page, isAuthorized]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stopCamera = useCallback(() => {
    if (scanLoopRef.current) {
      clearInterval(scanLoopRef.current);
      scanLoopRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const submitCheckIn = useCallback(
    async (rawInput) => {
      const trimmed = String(rawInput || '').trim();
      if (!trimmed || processingCodeRef.current) return;

      processingCodeRef.current = true;
      setCheckingIn(true);
      setScanFeedback({ type: '', title: '', message: '' });

      try {
        const payload = trimmed.startsWith('{')
          ? { qrData: trimmed }
          : { checkInCode: trimmed };
        const res = await eventService.checkInAttendee(eventId, payload);
        const checkedBooking = res?.data?.booking;
        setScanFeedback({
          type: 'success',
          title: 'Check-In Verified',
          message: `${checkedBooking?.user?.fullName || 'Attendee'} is now marked as attended (checked in at ${formatDateTime(
            checkedBooking?.checkedInAt || new Date()
          )}) and unlocked for the 24-Hour Post-Event Mixer.`,
        });
        setManualInput('');
        await loadData();
      } catch (err) {
        const firstValidation = err?.errors?.[0]?.message;
        const msg = firstValidation || err.message || 'Check-in verification failed.';
        const lower = msg.toLowerCase();
        const title = lower.includes('already')
          ? 'Already Checked In'
          : lower.includes('cancel')
          ? 'Booking Cancelled'
          : lower.includes('event')
          ? 'Wrong Event'
          : 'Invalid Code';
        setScanFeedback({
          type: 'error',
          title,
          message: msg,
        });
      } finally {
        setCheckingIn(false);
        processingCodeRef.current = false;
      }
    },
    [eventId, loadData]
  );

  const startCameraScanner = async () => {
    setCameraNotice('');
    if (typeof window === 'undefined' || !navigator?.mediaDevices?.getUserMedia) {
      setCameraNotice(
        'Camera access is unavailable in this browser context. Enter the 16-character ticket code manually below.'
      );
      return;
    }

    if (typeof window.BarcodeDetector === 'undefined') {
      setCameraNotice(
        'Automatic browser QR decoding (BarcodeDetector) is not supported in this browser. Enter or scan-gun paste the code manually below.'
      );
      return;
    }

    try {
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);

      scanLoopRef.current = setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2 || processingCodeRef.current) {
          return;
        }
        try {
          const barcodes = await detector.detect(videoRef.current);
          if (barcodes.length > 0 && barcodes[0].rawValue) {
            await submitCheckIn(barcodes[0].rawValue);
            stopCamera();
          }
        } catch {
          // Ignore transient frame detection errors
        }
      }, 600);
    } catch {
      stopCamera();
      setCameraNotice(
        'Camera permission denied or no camera available. Use manual ticket code entry below.'
      );
    }
  };

  if (!isAuthorized) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-light-surface-container border border-light-outline-variant rounded-xl p-8 text-center flex flex-col items-center gap-4 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-tertiary-95 text-tertiary-20 flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="font-headline text-headline-sm text-charcoal-text">
          Organizer Access Required
        </h1>
        <p className="text-body-md text-light-on-surface-variant">
          Only approved organizers or platform administrators can manage attendees and scan check-in
          tickets.
        </p>
        <div className="flex items-center justify-center gap-2">
          <Link
            href="/become-organizer"
            className="px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
          >
            Apply to Become Organizer
          </Link>
          <Link
            href="/events"
            className="px-4 py-2 rounded-md border border-light-outline text-charcoal-text font-label text-label-md"
          >
            Explore Activities
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return <LoadingState message="Loading event attendees & scanner..." />;
  }

  if (error || !event) {
    return (
      <div className="max-w-4xl mx-auto flex flex-col gap-4">
        <Link
          href="/organizer"
          className="inline-flex items-center gap-1.5 font-label text-label-md text-light-on-surface-variant hover:text-charcoal-text"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Organizer Studio</span>
        </Link>
        <ErrorState
          title="Unable to load event roster"
          message={error || 'Event unavailable.'}
          onRetry={loadData}
        />
      </div>
    );
  }

  const checkedInCount = attendees.filter((a) => a.checkedIn).length;
  const canCheckIn = ['published', 'completed'].includes(event.status);

  const filteredAttendees = attendees.filter((row) => {
    const q = attendeeSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      row.user?.fullName?.toLowerCase().includes(q) ||
      row.user?.email?.toLowerCase().includes(q) ||
      row.user?.city?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-5 sm:gap-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/organizer"
          className="inline-flex items-center gap-1.5 font-label text-label-md text-light-on-surface-variant hover:text-charcoal-text"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Organizer Studio</span>
        </Link>
        <StatusBadge value={event.status} />
      </div>

      {/* Selected Event Summary & Counts matching AttendeeManagementDesktop & Mobile */}
      <section className="bg-light-surface-container border border-light-outline-variant rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="font-label text-label-sm uppercase text-light-primary">
            Selected Event
          </span>
          <h1 className="font-headline text-headline-sm sm:text-headline-md text-charcoal-text mt-0.5">
            {event.title}
          </h1>
          <p className="text-body-sm text-light-on-surface-variant mt-0.5">
            {formatDateTime(event.startDateTime)} · {event.location?.city}
            {event.location?.address ? `, ${event.location.address}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <div className="px-4 py-2 rounded-lg bg-sage-secondary text-deep-emerald text-center">
            <span className="font-headline text-title-lg font-bold block leading-tight tabular-nums">
              {checkedInCount} / {pagination.total}
            </span>
            <span className="text-label-sm">Checked In</span>
          </div>
          <div className="px-4 py-2 rounded-lg bg-light-surface border border-light-outline-variant text-center">
            <span className="font-headline text-title-lg font-bold block leading-tight text-charcoal-text tabular-nums">
              {event.bookedCount ?? 0} / {event.capacity}
            </span>
            <span className="text-label-sm text-light-on-surface-variant">Capacity</span>
          </div>
        </div>
      </section>

      {/* QR Check-In Scanner matching QrCheckInDesktop & QrCheckInMobile */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-light-surface-container border border-light-outline-variant rounded-xl p-5 sm:p-6 flex flex-col gap-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-label text-label-sm uppercase text-light-primary">
                QR Check-In Scanner
              </span>
              <h2 className="font-title text-title-md text-charcoal-text">
                Verify Attendee Tickets
              </h2>
            </div>

            {canCheckIn &&
              (cameraActive ? (
                <Button variant="outline" size="sm" onClick={stopCamera}>
                  <CameraOff className="w-3.5 h-3.5 mr-1.5" />
                  Stop Camera
                </Button>
              ) : (
                <Button variant="outline" size="sm" onClick={startCameraScanner}>
                  <Camera className="w-3.5 h-3.5 mr-1.5" />
                  Scan with Camera
                </Button>
              ))}
          </div>

          {!canCheckIn && (
            <div className="p-3 rounded-lg bg-tertiary-95 border border-warm-amber text-tertiary-20 text-body-sm">
              Check-in is only enabled once this event is <strong>Published</strong> or{' '}
              <strong>Completed</strong> (current status: {event.status}).
            </div>
          )}

          {cameraNotice && (
            <div className="p-3 rounded-lg bg-light-surface border border-light-outline-variant text-charcoal-text text-body-sm">
              {cameraNotice}
            </div>
          )}

          {cameraActive ? (
            <div className="rounded-lg overflow-hidden border-2 border-emerald-primary bg-black">
              <video ref={videoRef} className="w-full h-56 object-cover" muted playsInline />
            </div>
          ) : (
            <div className="aspect-video max-h-56 rounded-lg bg-charcoal-text text-light-on-primary flex flex-col items-center justify-center gap-2.5 p-6 border-2 border-dashed border-emerald-primary">
              <ScanLine className="w-10 h-10 text-emerald-primary" aria-hidden="true" />
              <p className="font-title text-title-md">Camera QR Scanner Ready</p>
              <p className="text-body-sm text-primary-95 text-center max-w-xs">
                Use &ldquo;Scan with Camera&rdquo; or enter the attendee&apos;s 16-character check-in
                code below.
              </p>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitCheckIn(manualInput);
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              disabled={!canCheckIn || checkingIn}
              placeholder="Enter 16-character ticket code or paste QR payload..."
              className="flex-1 rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 font-mono text-mono-sm text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!canCheckIn || !manualInput.trim() || checkingIn}
              className="px-6 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg shrink-0 disabled:opacity-45"
            >
              {checkingIn ? 'Verifying...' : 'Verify'}
            </button>
          </form>
        </div>

        {/* Live Scan Verification Feedback Card */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {scanFeedback.message ? (
            <div
              role={scanFeedback.type === 'success' ? 'status' : 'alert'}
              className={`bg-light-surface-container rounded-xl p-6 flex flex-col gap-3 shadow-sm border ${
                scanFeedback.type === 'success'
                  ? 'border-emerald-primary'
                  : 'border-light-error'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-full flex items-center justify-center ${
                  scanFeedback.type === 'success'
                    ? 'bg-sage-secondary text-deep-emerald'
                    : 'bg-light-error-container text-light-error'
                }`}
              >
                {scanFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-6 h-6" aria-hidden="true" />
                )}
              </div>
              <h3 className="font-headline text-headline-sm text-charcoal-text">
                {scanFeedback.title}
              </h3>
              <p className="text-body-md text-light-on-surface-variant">{scanFeedback.message}</p>
            </div>
          ) : (
            <div className="bg-light-surface-container border border-light-outline-variant rounded-xl p-6 flex flex-col justify-center gap-2 h-full">
              <p className="font-title text-title-md text-charcoal-text">
                Single-Use Check-In Protection
              </p>
              <p className="text-body-sm text-light-on-surface-variant leading-relaxed">
                Each confirmed booking issues a unique single-use QR ticket. Cancelled bookings,
                wrong-event passes, and duplicate check-ins are automatically rejected on the
                server.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Confirmed Attendees Roster matching AttendeeManagementDesktop & Mobile */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-primary" aria-hidden="true" />
            <h2 className="font-headline text-headline-sm text-charcoal-text">
              Confirmed Attendees ({pagination.total})
            </h2>
          </div>

          <div className="relative flex items-center w-full sm:w-80">
            <Search
              className="w-4 h-4 text-light-on-surface-variant absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={attendeeSearch}
              onChange={(e) => setAttendeeSearch(e.target.value)}
              placeholder="Search attendee name, email, or city..."
              className="w-full rounded border border-light-outline bg-light-surface-container pl-9 pr-3 py-2 text-body-sm text-charcoal-text focus:border-emerald-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
            />
          </div>
        </div>

        {attendees.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No confirmed attendees yet"
            description="Members who book this activity will appear here with their check-in status."
          />
        ) : (
          <div className="bg-light-surface-container border border-light-outline-variant rounded-xl overflow-hidden shadow-sm">
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface text-label-md text-light-on-surface-variant">
                    <th className="py-3.5 px-5 font-semibold">Attendee</th>
                    <th className="py-3.5 px-5 font-semibold">City</th>
                    <th className="py-3.5 px-5 font-semibold">Booked At</th>
                    <th className="py-3.5 px-5 font-semibold">Check-In Status</th>
                    <th className="py-3.5 px-5 text-right font-semibold">Safety</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant text-body-md">
                  {filteredAttendees.map((row) => (
                    <tr key={row.bookingId} className="hover:bg-light-surface/60">
                      <td className="py-4 px-5">
                        <p className="font-medium text-charcoal-text">
                          {row.user?.fullName || 'Member'}
                        </p>
                        <p className="text-body-sm text-light-on-surface-variant">
                          {row.user?.email}
                        </p>
                      </td>
                      <td className="py-4 px-5 text-body-sm text-light-on-surface-variant">
                        {row.user?.city || '—'}
                      </td>
                      <td className="py-4 px-5 text-body-sm text-light-on-surface-variant whitespace-nowrap">
                        {formatDateTime(row.bookedAt)}
                      </td>
                      <td className="py-4 px-5">
                        {row.checkedIn ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sage-secondary text-deep-emerald border border-emerald-primary text-label-sm">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            <span>
                              Checked In {row.checkedInAt ? formatDateTime(row.checkedInAt) : ''}
                            </span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-tertiary-95 text-tertiary-20 text-label-sm">
                            Not Checked In
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-5 text-right">
                        {row.user?._id && row.user._id !== user?._id && (
                          <button
                            type="button"
                            onClick={() => setReportTarget(row.user)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-label-sm text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container transition-colors"
                          >
                            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Report</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Attendee Cards */}
            <div className="md:hidden divide-y divide-light-outline-variant">
              {filteredAttendees.map((row) => (
                <div key={row.bookingId} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-title text-title-md text-charcoal-text truncate">
                      {row.user?.fullName || 'Member'}
                    </h3>
                    <p className="text-body-sm text-light-on-surface-variant truncate">
                      {row.user?.city || 'City hidden'} · Booked {formatDateTime(row.bookedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {row.checkedIn ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-sage-secondary text-deep-emerald border border-emerald-primary text-label-sm">
                        Checked In
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-tertiary-95 text-tertiary-20 text-label-sm">
                        Not Checked In
                      </span>
                    )}
                    {row.user?._id && row.user._id !== user?._id && (
                      <button
                        type="button"
                        onClick={() => setReportTarget(row.user)}
                        aria-label={`Report ${row.user.fullName}`}
                        className="p-1.5 rounded text-light-on-surface-variant hover:text-light-error"
                      >
                        <Flag className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-light-outline-variant">
              <PaginationBar pagination={pagination} onPageChange={setPage} />
            </div>
          </div>
        )}
      </section>

      <ReportModal
        isOpen={Boolean(reportTarget)}
        targetType="user"
        targetId={reportTarget?._id}
        targetLabel={reportTarget?.fullName}
        onClose={() => setReportTarget(null)}
      />
    </div>
  );
}

export default function OrganizerEventManagePage() {
  return (
    <ProtectedRoute>
      <OrganizerEventManageContent />
    </ProtectedRoute>
  );
}
