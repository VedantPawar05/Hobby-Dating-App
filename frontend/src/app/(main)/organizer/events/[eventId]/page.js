'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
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
import BackButton from '../../../../../components/common/BackButton.js';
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
  const [checkInFilter, setCheckInFilter] = useState('all');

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
      <div className="max-w-lg mx-auto my-12 bg-white border border-[#123524]/12 rounded-[32px] p-10 text-center flex flex-col items-center gap-4">
        <div className="w-14 h-14 rounded-3xl bg-[#FDE69A] text-[#123524] flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-[#123524]">
          Organizer Access Required
        </h1>
        <p className="text-sm text-[#123524]/75">
          Only approved organizers or platform administrators can manage attendees and scan check-in
          tickets.
        </p>
        <div className="flex items-center justify-center gap-2.5">
          <Link
            href="/become-organizer"
            className="px-5 py-2.5 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold"
          >
            Become an Organizer
          </Link>
          <Link
            href="/events"
            className="px-5 py-2.5 rounded-full border border-[#123524]/20 text-[#123524] text-xs font-semibold"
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
      <div className="max-w-4xl mx-auto space-y-4">
        <BackButton fallbackHref="/organizer" label="Back to Organizer Studio" />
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
    if (checkInFilter === 'checked_in' && !row.checkedIn) return false;
    if (checkInFilter === 'pending' && row.checkedIn) return false;
    const q = attendeeSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      row.user?.fullName?.toLowerCase().includes(q) ||
      row.user?.email?.toLowerCase().includes(q) ||
      row.user?.city?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton fallbackHref="/organizer" label="Back to Organizer Studio" />
        <StatusBadge value={event.status} />
      </div>

      {/* Selected Event Summary */}
      <section className="bg-white border border-[#123524]/12 rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
            Selected Event
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#123524] mt-0.5">
            {event.title}
          </h1>
          <p className="text-xs sm:text-sm text-[#123524]/70 mt-1">
            {formatDateTime(event.startDateTime)} · {event.location?.city}
            {event.location?.address ? `, ${event.location.address}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-5 py-3 rounded-2xl bg-[#B5F261] text-[#123524] text-center">
            <span className="font-display text-xl font-extrabold block leading-tight tabular-nums">
              {checkedInCount} / {pagination.total}
            </span>
            <span className="text-[11px] font-bold">Checked In</span>
          </div>
          <div className="px-5 py-3 rounded-2xl bg-[#F8F5EE] border border-[#123524]/10 text-center">
            <span className="font-display text-xl font-extrabold block leading-tight text-[#123524] tabular-nums">
              {event.bookedCount ?? 0} / {event.capacity}
            </span>
            <span className="text-[11px] font-semibold text-[#123524]/65">Capacity</span>
          </div>
        </div>
      </section>

      {/* Dark Forest QR Scanner Panel matching AI Studio OrganizerOpsPages */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-[#123524] text-[#F8F5EE] rounded-[28px] p-6 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#B5F261]">
                QR Check-In Scanner
              </span>
              <h2 className="font-display text-xl font-bold mt-0.5">Verify Attendee Tickets</h2>
            </div>

            {canCheckIn &&
              (cameraActive ? (
                <Button variant="lime" size="sm" onClick={stopCamera}>
                  <CameraOff className="w-3.5 h-3.5 mr-1.5" />
                  Stop Camera
                </Button>
              ) : (
                <Button variant="lime" size="sm" onClick={startCameraScanner}>
                  <Camera className="w-3.5 h-3.5 mr-1.5" />
                  Scan with Camera
                </Button>
              ))}
          </div>

          {!canCheckIn && (
            <div className="p-3.5 rounded-2xl bg-[#FDE69A] text-[#123524] text-xs font-medium">
              Check-in is only enabled once this event is <strong>Published</strong> or{' '}
              <strong>Completed</strong> (current status: {event.status}).
            </div>
          )}

          {cameraNotice && (
            <div className="p-3.5 rounded-2xl bg-white/10 text-[#F8F5EE] text-xs">{cameraNotice}</div>
          )}

          {cameraActive ? (
            <div className="rounded-2xl overflow-hidden border-2 border-[#B5F261] bg-black">
              <video ref={videoRef} className="w-full h-56 object-cover" muted playsInline />
            </div>
          ) : (
            <div className="rounded-3xl bg-[#0D261A] border-2 border-dashed border-[#B5F261]/45 h-48 flex flex-col items-center justify-center text-center p-5 gap-2">
              <ScanLine className="w-10 h-10 text-[#B5F261]" aria-hidden="true" />
              <p className="font-display text-sm font-bold">Camera QR Scanner Ready</p>
              <p className="text-xs text-[#F8F5EE]/70 max-w-xs">
                Use &ldquo;Scan with Camera&rdquo; or enter the attendee&apos;s 16-character
                check-in code below.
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
              className="flex-1 rounded-2xl bg-white px-4 py-3 font-mono-num text-xs text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#B5F261] disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!canCheckIn || !manualInput.trim() || checkingIn}
              className="px-6 py-3 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-xs font-bold shrink-0 cursor-pointer disabled:opacity-45"
            >
              {checkingIn ? 'Verifying...' : 'Verify Scan'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-5">
          {scanFeedback.message ? (
            <div
              role={scanFeedback.type === 'success' ? 'status' : 'alert'}
              className={`rounded-3xl p-6 space-y-3 border ${
                scanFeedback.type === 'success'
                  ? 'bg-[#B5F261] text-[#123524] border-[#123524]/15'
                  : 'bg-[#FEE2E2] text-[#991B1B] border-[#BA1A1A]/30'
              }`}
            >
              <div className="flex items-center gap-2 font-display text-lg font-extrabold">
                {scanFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-6 h-6 shrink-0" aria-hidden="true" />
                )}
                <span>{scanFeedback.title}</span>
              </div>
              <p className="text-sm font-medium leading-relaxed">{scanFeedback.message}</p>
            </div>
          ) : (
            <div className="bg-white border border-[#123524]/12 rounded-3xl p-7 space-y-2.5">
              <p className="font-display text-base font-bold text-[#123524]">
                Single-Use Check-In Protection
              </p>
              <p className="text-xs sm:text-sm text-[#123524]/75 leading-relaxed">
                Each confirmed booking issues a unique single-use QR ticket. Cancelled bookings,
                wrong-event passes, and duplicate check-ins are automatically rejected on the
                server.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Confirmed Attendees Roster */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#123524]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#123524] tabular-nums">
              Confirmed Attendees ({pagination.total})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <div className="flex items-center gap-1 bg-white border border-[#123524]/15 rounded-full p-1">
              {[
                { id: 'all', label: 'All' },
                { id: 'checked_in', label: 'Checked In' },
                { id: 'pending', label: 'Pending' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCheckInFilter(opt.id)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    checkInFilter === opt.id
                      ? 'bg-[#123524] text-[#F8F5EE]'
                      : 'text-[#123524]/70 hover:text-[#123524]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="relative flex items-center w-full sm:w-72">
              <Search
                className="w-4 h-4 text-[#123524]/45 absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={attendeeSearch}
                onChange={(e) => setAttendeeSearch(e.target.value)}
                placeholder="Search attendee name, email, or city..."
                className="w-full rounded-2xl border border-[#123524]/15 bg-white pl-10 pr-4 py-2.5 text-xs text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </div>
          </div>
        </div>

        {attendees.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No confirmed attendees yet"
            description="Members who book this activity will appear here with their check-in status."
          />
        ) : (
          <div className="bg-white border border-[#123524]/12 rounded-3xl overflow-hidden">
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#123524]/10 bg-[#F8F5EE] text-xs uppercase text-[#123524]/65">
                    <th className="py-3.5 px-5 font-bold">Attendee</th>
                    <th className="py-3.5 px-5 font-bold">City</th>
                    <th className="py-3.5 px-5 font-bold">Booked At</th>
                    <th className="py-3.5 px-5 font-bold">Check-In Status</th>
                    <th className="py-3.5 px-5 text-right font-bold">Safety</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#123524]/8">
                  {filteredAttendees.map((row) => (
                    <tr key={row.bookingId} className="hover:bg-[#F8F5EE]/50">
                      <td className="py-4 px-5">
                        <p className="font-bold text-[#123524]">{row.user?.fullName || 'Member'}</p>
                        <p className="text-xs text-[#123524]/65">{row.user?.email}</p>
                      </td>
                      <td className="py-4 px-5 text-xs text-[#123524]/70">
                        {row.user?.city || '—'}
                      </td>
                      <td className="py-4 px-5 text-xs text-[#123524]/70 whitespace-nowrap tabular-nums">
                        {formatDateTime(row.bookedAt)}
                      </td>
                      <td className="py-4 px-5">
                        {row.checkedIn ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            <span>
                              Checked In {row.checkedInAt ? formatDateTime(row.checkedInAt) : ''}
                            </span>
                          </span>
                        ) : (
                          <span className="px-3 py-1 rounded-full bg-[#FDE69A] text-[#123524] text-xs font-bold">
                            Not Checked In
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-5 text-right">
                        {row.user?._id && row.user._id !== user?._id && (
                          <button
                            type="button"
                            onClick={() => setReportTarget(row.user)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold text-[#123524]/65 hover:text-[#991B1B] hover:bg-[#FEE2E2]/60 transition-colors cursor-pointer"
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

            <div className="md:hidden divide-y divide-[#123524]/10">
              {filteredAttendees.map((row) => (
                <div key={row.bookingId} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-bold text-[#123524] truncate">
                      {row.user?.fullName || 'Member'}
                    </h3>
                    <p className="text-xs text-[#123524]/65 truncate">
                      {row.user?.city || 'City hidden'} · {formatDateTime(row.bookedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {row.checkedIn ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold">
                        Checked In
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FDE69A] text-[#123524] text-xs font-bold">
                        Pending
                      </span>
                    )}
                    {row.user?._id && row.user._id !== user?._id && (
                      <button
                        type="button"
                        onClick={() => setReportTarget(row.user)}
                        aria-label={`Report ${row.user.fullName}`}
                        className="p-1.5 rounded-full text-[#123524]/55 hover:text-[#991B1B]"
                      >
                        <Flag className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-[#123524]/10">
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
