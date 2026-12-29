'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Ticket,
  Eye,
  X,
  CalendarDays,
  Users,
  MapPin,
  Info,
  AlertCircle,
  Ban,
  CheckCircle2,
} from 'lucide-react';
import adminService from '../../../services/admin.service.js';
import Card from '../../../components/common/Card.js';
import Button from '../../../components/common/Button.js';
import LoadingState from '../../../components/common/LoadingState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import EmptyState from '../../../components/common/EmptyState.js';
import ConfirmDialog from '../../../components/common/ConfirmDialog.js';
import StatusBadge from '../../../components/admin/StatusBadge.js';
import PaginationBar from '../../../components/admin/PaginationBar.js';
import {
  formatDateTime,
  formatPrice,
  getAvailableSlots,
} from '../../../utils/formatters.js';

const PAYMENT_STATUS_LABELS = {
  not_required: 'Not Required',
  pending: 'Payment Pending',
  succeeded: 'Payment Succeeded',
  failed: 'Payment Failed',
  cancelled: 'Payment Cancelled',
  refunded: 'Payment Refunded',
};

const REFUND_STATUS_LABELS = {
  none: 'No Refund',
  refunded: 'Simulated Refund Recorded',
};

function getPaymentStatusBadge(booking) {
  const raw = booking?.paymentStatus;
  if (!raw) {
    return { value: 'unavailable', label: 'Unavailable' };
  }
  const baseLabel = PAYMENT_STATUS_LABELS[raw] || String(raw).replace(/_/g, ' ');
  const isSimulated = booking?.paymentProvider === 'dummy_simulator';
  const label =
    isSimulated && (raw === 'succeeded' || raw === 'refunded')
      ? `${baseLabel} (Simulated)`
      : baseLabel;
  return { value: raw, label };
}

function getRefundStatusBadge(booking) {
  const raw = booking?.refundStatus;
  if (!raw) {
    return { value: 'unavailable', label: 'Unavailable' };
  }
  const label = REFUND_STATUS_LABELS[raw] || String(raw).replace(/_/g, ' ');
  return { value: raw, label };
}

function formatBookingAmount(amount, currency = 'INR', paymentStatus = null) {
  if (typeof amount !== 'number' || Number.isNaN(amount)) {
    return 'Unavailable';
  }
  if ((paymentStatus === 'not_required' || !paymentStatus) && amount === 0) {
    return 'Free';
  }
  const symbol = currency === 'INR' || !currency ? '₹' : `${currency} `;
  const formatted = Number.isInteger(amount)
    ? amount.toLocaleString('en-IN')
    : amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${symbol}${formatted}`;
}

function getCancellationSummary(booking) {
  if (!booking || booking.status !== 'cancelled') return null;
  if (booking.refundStatus === 'refunded') {
    const amt = formatBookingAmount(booking.refundAmount, booking.currency, 'refunded');
    return `Refund recorded (${amt})${booking.refundReference ? ` · Ref ${booking.refundReference}` : ''}`;
  }
  if (booking.paymentStatus === 'cancelled' || (booking.amountPaid === 0 && booking.paymentProvider)) {
    return 'Cancelled prior to payment confirmation — no charge taken.';
  }
  if ((booking.amountPaid ?? 0) === 0) {
    return 'Free event booking cancelled — no refund applicable.';
  }
  return 'Cancelled — no refund recorded.';
}

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [filters, setFilters] = useState({ search: '', status: '', page: 1 });
  const [searchInput, setSearchInput] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackSuccess, setFeedbackSuccess] = useState('');

  const [selectedDetails, setSelectedDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [cancelDialog, setCancelDialog] = useState({
    open: false,
    booking: null,
    submitting: false,
  });

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getBookings({ ...filters, limit: 10 });
      setBookings(res?.data?.bookings || []);
      if (res?.data?.pagination) {
        setPagination(res.data.pagination);
      }
    } catch (err) {
      setError(err.message || 'Failed to load platform bookings.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setFilters((prev) => ({ ...prev, search: searchInput.trim(), page: 1 }));
  };

  const handleOpenDetails = async (bookingId) => {
    setFeedbackError('');
    setDetailsLoading(true);
    setSelectedDetails({ loading: true });
    try {
      const res = await adminService.getBookingDetails(bookingId);
      setSelectedDetails(res?.data?.booking || null);
    } catch (err) {
      setSelectedDetails(null);
      setFeedbackError(err.message || 'Could not load booking details.');
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleConfirmCancelBooking = async (reason) => {
    const targetBooking = cancelDialog.booking;
    if (!targetBooking) return;

    setCancelDialog((prev) => ({ ...prev, submitting: true }));
    setFeedbackError('');
    setFeedbackSuccess('');

    try {
      const res = await adminService.cancelBooking(targetBooking._id, reason);
      const updatedBooking = res?.data?.booking;
      setFeedbackSuccess(
        `Booking cancelled for ${targetBooking.user?.fullName || 'member'} and capacity slot released.`
      );
      setCancelDialog({ open: false, booking: null, submitting: false });
      if (selectedDetails?._id === targetBooking._id && updatedBooking) {
        setSelectedDetails(updatedBooking);
      }
      fetchBookings();
    } catch (err) {
      setFeedbackError(err.message || 'Failed to cancel booking.');
      setCancelDialog((prev) => ({ ...prev, submitting: false }));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-primary-20">
          Booking Management
        </h1>
        <p className="text-sm text-primary-30 mt-1">
          Inspect event reservations, capacity utilization, and perform safe administrative cancellations.
        </p>
      </div>

      <div className="p-4 rounded-2xl border border-emerald-primary/20 bg-primary-95 text-deep-emerald flex items-start space-x-3">
        <Info className="w-4 h-4 text-emerald-primary shrink-0 mt-0.5" />
        <p className="text-xs leading-relaxed">
          Administrative cancellations atomically release the event capacity slot and record an
          audit entry. Paid bookings recorded with completed simulated payment update to simulated
          refund status; no real payment gateway transfer is executed.
        </p>
      </div>

      {feedbackSuccess && (
        <div className="p-3.5 rounded-xl border bg-primary-95 border-emerald-primary/30 text-deep-emerald text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedbackSuccess}</span>
        </div>
      )}

      {feedbackError && (
        <div className="p-3.5 rounded-xl border bg-light-error-container border-light-error/30 text-light-on-error-container text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{feedbackError}</span>
        </div>
      )}

      {/* Search & Status Filters */}
      <Card className="p-4 bg-light-surface-container border-light-outline-variant">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-primary-40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by user name, email, event title, or city..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-light-surface border border-light-outline-variant rounded-xl text-primary-20 placeholder:text-primary-40 focus:outline-none focus:ring-2 focus:ring-emerald-primary/20 focus:border-emerald-primary"
            />
          </div>

          <select
            aria-label="Filter bookings by status"
            value={filters.status}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, status: e.target.value, page: 1 }))
            }
            className="w-full px-3 py-2 text-sm bg-[#F8F5EE] border border-[#123524]/15 rounded-2xl text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
          >
            <option value="">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="pending_payment">Pending Payment</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <div className="flex items-center gap-2">
            <Button type="submit" variant="primary" size="sm" className="flex-1">
              Search
            </Button>
            {(filters.search || filters.status) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchInput('');
                  setFilters({ search: '', status: '', page: 1 });
                }}
              >
                Reset
              </Button>
            )}
          </div>
        </form>
      </Card>

      {loading ? (
        <LoadingState message="Loading platform bookings..." />
      ) : error ? (
        <ErrorState title="Unable to load bookings" message={error} onRetry={fetchBookings} />
      ) : bookings.length === 0 ? (
        <Card className="p-6 bg-light-surface-container border-light-outline-variant">
          <EmptyState
            icon={Ticket}
            title="No bookings match your filters"
            description="Try clearing the status filter or searching with another member name, email, or event title."
            actionLabel={filters.search || filters.status ? 'Clear Filters' : undefined}
            onAction={() => {
              setSearchInput('');
              setFilters({ search: '', status: '', page: 1 });
            }}
          />
        </Card>
      ) : (
        <Card className="p-4 sm:p-5 bg-light-surface-container border-light-outline-variant space-y-4">
          {/* Desktop Table */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant text-xs font-semibold uppercase tracking-wider text-primary-40">
                  <th className="py-3 pr-4">Attendee</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Capacity</th>
                  <th className="py-3 px-4">Booked Date</th>
                  <th className="py-3 px-4">Payment &amp; Refund</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant/60 text-sm">
                {bookings.map((booking) => {
                  const attendee = booking.user;
                  const event = booking.event;
                  const bookedCount = event?.bookedCount ?? 0;
                  const capacity = event?.capacity ?? 0;
                  const paymentBadge = getPaymentStatusBadge(booking);
                  const refundBadge = getRefundStatusBadge(booking);
                  const amountDisplay = formatBookingAmount(
                    booking.amountPaid,
                    booking.currency,
                    booking.paymentStatus
                  );

                  return (
                    <tr key={booking._id} className="hover:bg-light-surface/60 transition-colors">
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-primary-20">
                          {attendee?.fullName || 'Unknown User'}
                        </p>
                        <p className="text-xs text-primary-40">{attendee?.email || 'No email'}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-primary-20">
                          {event?.title || 'Deleted Event'}
                        </p>
                        <p className="text-xs text-primary-40">
                          {event?.category || 'Activity'}
                          {event?.location?.city ? ` • ${event.location.city}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-primary-30">
                        <span className="font-semibold text-primary-20">
                          {bookedCount} / {capacity}
                        </span>{' '}
                        spots
                      </td>
                      <td className="py-3.5 px-4 text-xs text-primary-30 whitespace-nowrap">
                        {formatDateTime(booking.bookedAt || booking.createdAt)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge value={paymentBadge.value} label={paymentBadge.label} />
                            {booking.refundStatus === 'refunded' && (
                              <StatusBadge value={refundBadge.value} label={refundBadge.label} />
                            )}
                          </div>
                          <span className="text-xs text-primary-40">
                            Paid: <strong className="text-primary-20">{amountDisplay}</strong>
                            {booking.status !== 'cancelled' && booking.refundStatus === 'none'
                              ? ' • Refund: None'
                              : ''}
                          </span>
                          {booking.status === 'cancelled' && (
                            <span className="text-[11px] text-primary-30 leading-snug">
                              {getCancellationSummary(booking)}
                              {booking.cancelledAt
                                ? ` · ${formatDateTime(booking.cancelledAt)}`
                                : ''}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge value={booking.status} />
                          {booking.checkedIn && (
                            <StatusBadge value="checked_in" label="Checked In" />
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 pl-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenDetails(booking._id)}
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" />
                            View
                          </Button>
                          {(booking.status === 'confirmed' ||
                            booking.status === 'pending_payment') && (
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() =>
                                setCancelDialog({
                                  open: true,
                                  booking,
                                  submitting: false,
                                })
                              }
                            >
                              <Ban className="w-3.5 h-3.5 mr-1" />
                              Cancel
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile & Tablet Stacked Cards */}
          <div className="lg:hidden space-y-3">
            {bookings.map((booking) => {
              const attendee = booking.user;
              const event = booking.event;
              const bookedCount = event?.bookedCount ?? 0;
              const capacity = event?.capacity ?? 0;
              const paymentBadge = getPaymentStatusBadge(booking);
              const refundBadge = getRefundStatusBadge(booking);
              const amountDisplay = formatBookingAmount(
                booking.amountPaid,
                booking.currency,
                booking.paymentStatus
              );

              return (
                <div
                  key={booking._id}
                  className="p-4 rounded-xl bg-light-surface border border-light-outline-variant space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-primary-20 truncate">
                        {attendee?.fullName || 'Unknown User'}
                      </p>
                      <p className="text-xs text-primary-40 truncate">
                        {attendee?.email || 'No email'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1 justify-end shrink-0">
                      <StatusBadge value={booking.status} />
                      {booking.checkedIn && (
                        <StatusBadge value="checked_in" label="Checked In" />
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-primary-30 space-y-1.5">
                    <p className="font-semibold text-primary-20">
                      {event?.title || 'Deleted Event'}
                    </p>
                    <p>
                      Capacity: <strong className="text-primary-20">{bookedCount}/{capacity}</strong> •{' '}
                      {formatDateTime(booking.bookedAt || booking.createdAt)}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <StatusBadge value={paymentBadge.value} label={paymentBadge.label} />
                      <StatusBadge value={refundBadge.value} label={refundBadge.label} />
                      <span className="text-primary-40">
                        Paid: <strong className="text-primary-20">{amountDisplay}</strong>
                      </span>
                    </div>
                    {booking.status === 'cancelled' && (
                      <p className="text-[11px] text-primary-30 bg-white/70 rounded-lg px-2.5 py-1.5 border border-light-outline-variant/60">
                        {getCancellationSummary(booking)}
                        {booking.cancelledAt
                          ? ` • Cancelled ${formatDateTime(booking.cancelledAt)}`
                          : ''}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-light-outline-variant/60">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenDetails(booking._id)}
                    >
                      <Eye className="w-3.5 h-3.5 mr-1" />
                      View
                    </Button>
                    {(booking.status === 'confirmed' || booking.status === 'pending_payment') && (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() =>
                          setCancelDialog({
                            open: true,
                            booking,
                            submitting: false,
                          })
                        }
                      >
                        <Ban className="w-3.5 h-3.5 mr-1" />
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <PaginationBar
            pagination={pagination}
            onPageChange={(nextPage) => setFilters((prev) => ({ ...prev, page: nextPage }))}
          />
        </Card>
      )}

      {/* Booking Detail Modal */}
      {selectedDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary-20/50 backdrop-blur-sm p-4">
          <div className="bg-light-surface-container rounded-2xl border border-light-outline-variant shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-light-outline-variant pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-primary-20">Booking Details</h3>
                <p className="text-xs text-primary-40">
                  Read-only reservation &amp; capacity overview
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetails(null)}
                className="p-1.5 rounded-lg text-primary-40 hover:text-primary-20 hover:bg-light-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailsLoading || selectedDetails.loading ? (
              <LoadingState message="Loading booking details..." />
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge value={selectedDetails.status} />
                  {selectedDetails.checkedIn && (
                    <StatusBadge value="checked_in" label="QR Checked In" />
                  )}
                  <span className="text-xs text-primary-40">
                    Booking ID: <span className="font-mono">{selectedDetails._id}</span>
                  </span>
                </div>

                {/* Attendee Card */}
                <div className="p-4 bg-light-surface rounded-xl border border-light-outline-variant space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-primary-40">
                    Attendee Information
                  </p>
                  <p className="text-sm font-bold text-primary-20">
                    {selectedDetails.user?.fullName || 'Unknown User'}
                  </p>
                  <p className="text-xs text-primary-30">
                    {selectedDetails.user?.email}
                    {selectedDetails.user?.city ? ` • ${selectedDetails.user.city}` : ''}
                  </p>
                  {selectedDetails.user?.role && (
                    <div className="pt-1 flex items-center gap-2">
                      <StatusBadge value={selectedDetails.user.role} />
                      <StatusBadge
                        value={selectedDetails.user.isActive !== false ? 'active' : 'suspended'}
                      />
                    </div>
                  )}
                </div>

                {/* Event & Capacity Card */}
                <div className="p-4 bg-light-surface rounded-xl border border-light-outline-variant space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-primary-40">
                    Event &amp; Capacity
                  </p>
                  <p className="text-sm font-bold text-primary-20">
                    {selectedDetails.event?.title || 'Event unavailable'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-primary-30">
                    <p className="flex items-center gap-1.5">
                      <CalendarDays className="w-3.5 h-3.5 text-primary-40" />
                      {selectedDetails.event?.startDateTime
                        ? formatDateTime(selectedDetails.event.startDateTime)
                        : 'No schedule'}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-primary-40" />
                      {[
                        selectedDetails.event?.location?.address,
                        selectedDetails.event?.location?.city,
                      ]
                        .filter(Boolean)
                        .join(', ') || 'No location'}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-primary-40" />
                      {selectedDetails.event?.bookedCount ?? 0} /{' '}
                      {selectedDetails.event?.capacity ?? 0} booked (
                      {getAvailableSlots(
                        selectedDetails.event?.bookedCount,
                        selectedDetails.event?.capacity
                      )}{' '}
                      left)
                    </p>
                    <p className="font-medium text-primary-20">
                      Price: {formatPrice(selectedDetails.event?.price)}
                    </p>
                  </div>
                  {selectedDetails.event?.organizer && (
                    <p className="text-xs text-primary-40 pt-1 border-t border-light-outline-variant">
                      Organizer: {selectedDetails.event.organizer.fullName} (
                      {selectedDetails.event.organizer.email})
                    </p>
                  )}
                </div>

                {/* Payment & Refund Details Card */}
                <div className="p-4 bg-light-surface rounded-xl border border-light-outline-variant space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-primary-40">
                      Payment &amp; Refund Details
                    </p>
                    {selectedDetails.paymentProvider === 'dummy_simulator' && (
                      <span className="text-[11px] text-tertiary-20 font-medium">
                        Simulated Provider Only
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <p className="text-primary-40 mb-1">Payment Status</p>
                      <StatusBadge
                        value={getPaymentStatusBadge(selectedDetails).value}
                        label={getPaymentStatusBadge(selectedDetails).label}
                      />
                    </div>
                    <div>
                      <p className="text-primary-40 mb-1">Amount Paid</p>
                      <p className="font-semibold text-primary-20">
                        {formatBookingAmount(
                          selectedDetails.amountPaid,
                          selectedDetails.currency,
                          selectedDetails.paymentStatus
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-primary-40 mb-1">Refund Status</p>
                      <StatusBadge
                        value={getRefundStatusBadge(selectedDetails).value}
                        label={getRefundStatusBadge(selectedDetails).label}
                      />
                    </div>
                  </div>

                  {selectedDetails.status === 'cancelled' && (
                    <div className="pt-2 border-t border-light-outline-variant text-xs text-primary-30 space-y-1">
                      <p className="font-semibold text-primary-20">Cancellation Summary</p>
                      <p>{getCancellationSummary(selectedDetails)}</p>
                      {selectedDetails.cancelledAt && (
                        <p className="text-primary-40">
                          Cancelled on {formatDateTime(selectedDetails.cancelledAt)}
                        </p>
                      )}
                    </div>
                  )}

                  {(selectedDetails.paymentReference ||
                    selectedDetails.refundStatus === 'refunded') && (
                    <div className="pt-2 border-t border-light-outline-variant text-xs text-primary-30 space-y-1">
                      {selectedDetails.paymentReference && (
                        <p>
                          Payment Ref:{' '}
                          <span className="font-mono text-primary-20">
                            {selectedDetails.paymentReference}
                          </span>
                        </p>
                      )}
                      {selectedDetails.refundStatus === 'refunded' && (
                        <p>
                          Simulated Refund Amount:{' '}
                          <strong className="text-primary-20">
                            {formatBookingAmount(
                              selectedDetails.refundAmount,
                              selectedDetails.currency,
                              'refunded'
                            )}
                          </strong>
                          {selectedDetails.refundReference
                            ? ` (Ref: ${selectedDetails.refundReference})`
                            : ''}
                          {selectedDetails.refundedAt
                            ? ` on ${formatDateTime(selectedDetails.refundedAt)}`
                            : ''}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Timestamps */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-light-surface border border-light-outline-variant rounded-xl">
                    <p className="text-primary-40">Booked At</p>
                    <p className="font-semibold text-primary-20 mt-0.5">
                      {formatDateTime(selectedDetails.bookedAt || selectedDetails.createdAt)}
                    </p>
                  </div>
                  <div className="p-3 bg-light-surface border border-light-outline-variant rounded-xl">
                    <p className="text-primary-40">
                      {selectedDetails.cancelledAt ? 'Cancelled At' : 'Check-in Time'}
                    </p>
                    <p className="font-semibold text-primary-20 mt-0.5">
                      {selectedDetails.cancelledAt
                        ? formatDateTime(selectedDetails.cancelledAt)
                        : selectedDetails.checkedInAt
                          ? formatDateTime(selectedDetails.checkedInAt)
                          : 'Not checked in'}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={cancelDialog.open}
        title="Cancel Member Booking?"
        description={`Cancelling this reservation for ${
          cancelDialog.booking?.user?.fullName || 'this member'
        } decrements the event's bookedCount atomically.`}
        confirmLabel="Cancel Booking"
        confirmVariant="danger"
        showReason
        requireReason
        reasonLabel="Cancellation Reason"
        reasonPlaceholder="Explain why this booking is being cancelled by moderation..."
        loading={cancelDialog.submitting}
        onConfirm={handleConfirmCancelBooking}
        onClose={() => setCancelDialog({ open: false, booking: null, submitting: false })}
      />
    </div>
  );
}
