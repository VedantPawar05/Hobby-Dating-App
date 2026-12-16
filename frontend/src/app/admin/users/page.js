'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search,
  UserCheck,
  UserX,
  Eye,
  X,
  CheckCircle2,
  AlertCircle,
  Users as UsersIcon,
  UserCog,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.js';
import adminService from '../../../services/admin.service.js';
import Card from '../../../components/common/Card.js';
import Button from '../../../components/common/Button.js';
import LoadingState from '../../../components/common/LoadingState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import EmptyState from '../../../components/common/EmptyState.js';
import ConfirmDialog from '../../../components/common/ConfirmDialog.js';
import StatusBadge from '../../../components/admin/StatusBadge.js';
import PaginationBar from '../../../components/admin/PaginationBar.js';
import { formatDate } from '../../../utils/formatters.js';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const actionLockRef = useRef(false);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [filters, setFilters] = useState({ search: '', role: '', isActive: '', page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Detail modal / aside state
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  // Confirm suspension / reactivation / role change dialog state
  const [dialogState, setDialogState] = useState({
    open: false,
    mode: null,
    user: null,
    nextRole: null,
    submitting: false,
  });

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getUsers({ ...filters, limit: 10 });
      setUsers(res?.data?.users || []);
      if (res?.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      setError(err.message || 'Failed to load registered users.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleOpenDetails = async (userId) => {
    setDetailsLoading(true);
    setSelectedDetails({ loading: true });
    try {
      const res = await adminService.getUserDetails(userId);
      setSelectedDetails(res?.data || null);
    } catch (err) {
      setSelectedDetails(null);
      setFeedback({ type: 'error', message: err.message || 'Could not load user details.' });
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleConfirmAction = async (reason) => {
    const { mode, user, nextRole } = dialogState;
    if (!user || actionLockRef.current) return;
    actionLockRef.current = true;
    setDialogState((prev) => ({ ...prev, submitting: true }));
    setFeedback({ type: '', message: '' });

    try {
      if (mode === 'suspend') {
        await adminService.suspendUser(user._id, reason);
        setFeedback({ type: 'success', message: `${user.fullName}'s account has been suspended.` });
      } else if (mode === 'role') {
        await adminService.updateUserRole(user._id, { role: nextRole, reason });
        setFeedback({
          type: 'success',
          message: `${user.fullName} updated to '${nextRole}' role.`,
        });
      } else {
        await adminService.reactivateUser(user._id, reason);
        setFeedback({
          type: 'success',
          message: `${user.fullName}'s account has been reactivated.`,
        });
      }
      setDialogState({ open: false, mode: null, user: null, nextRole: null, submitting: false });
      fetchUsers();
      if (selectedDetails?.user?._id === user._id) {
        handleOpenDetails(user._id);
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Action failed. Please try again.' });
      setDialogState((prev) => ({ ...prev, submitting: false }));
    } finally {
      actionLockRef.current = false;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-primary-20">
          User Management
        </h1>
        <p className="text-sm text-primary-30 mt-1">
          Inspect registered accounts, manage roles, and suspend or reactivate members.
        </p>
      </div>

      {feedback.message && (
        <div
          className={`p-3.5 rounded-xl text-sm flex items-center ${
            feedback.type === 'success'
              ? 'bg-primary-95 border border-emerald-primary/30 text-deep-emerald'
              : 'bg-light-error-container border border-light-error/30 text-light-on-error-container'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 mr-2 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 mr-2 shrink-0" />
          )}
          {feedback.message}
        </div>
      )}

      <Card className="p-4 sm:p-5 space-y-4 bg-light-surface-container border-light-outline-variant">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-grow">
            <Search className="w-4 h-4 text-primary-40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))}
              placeholder="Search by name, email, or city..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-light-surface border border-light-outline-variant rounded-xl text-primary-20 placeholder:text-primary-40 focus:outline-none focus:ring-2 focus:ring-emerald-primary/20 focus:border-emerald-primary"
            />
          </div>

          <select
            value={filters.role}
            onChange={(e) => setFilters((prev) => ({ ...prev, role: e.target.value, page: 1 }))}
            className="px-3 py-2 text-sm bg-light-surface border border-light-outline-variant rounded-xl text-primary-20"
          >
            <option value="">All Roles</option>
            <option value="user">User</option>
            <option value="organizer">Organizer</option>
            <option value="admin">Admin</option>
          </select>

          <select
            value={filters.isActive}
            onChange={(e) => setFilters((prev) => ({ ...prev, isActive: e.target.value, page: 1 }))}
            className="px-3 py-2 text-sm bg-light-surface border border-light-outline-variant rounded-xl text-primary-20"
          >
            <option value="">All Statuses</option>
            <option value="true">Active</option>
            <option value="false">Suspended</option>
          </select>
        </div>

        {loading ? (
          <LoadingState message="Loading registered users..." />
        ) : error ? (
          <ErrorState title="Could not load users" message={error} onRetry={fetchUsers} />
        ) : users.length === 0 ? (
          <EmptyState
            icon={UsersIcon}
            title="No users match those filters"
            description="Adjust your search query or filters to see other registered accounts."
            actionLabel="Clear filters"
            onAction={() => setFilters({ search: '', role: '', isActive: '', page: 1 })}
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-light-outline-variant text-xs uppercase tracking-wider text-primary-40">
                    <th className="py-3 pr-4 font-semibold">Member</th>
                    <th className="py-3 px-4 font-semibold">City</th>
                    <th className="py-3 px-4 font-semibold">Role</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 pl-4 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/60">
                  {users.map((u) => (
                    <tr key={u._id} className="hover:bg-light-surface/60 transition-colors">
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-primary-20">{u.fullName}</p>
                        <p className="text-xs text-primary-40">{u.email}</p>
                      </td>
                      <td className="py-3.5 px-4 text-primary-30">{u.city || '—'}</td>
                      <td className="py-3.5 px-4">
                        <StatusBadge value={u.role} />
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge value={u.isActive ? 'active' : 'suspended'} />
                      </td>
                      <td className="py-3.5 pl-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenDetails(u._id)}
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" />
                            View
                          </Button>
                          {u.role !== 'admin' && u._id !== currentUser?._id && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  setDialogState({
                                    open: true,
                                    mode: 'role',
                                    user: u,
                                    nextRole: u.role === 'organizer' ? 'user' : 'organizer',
                                    submitting: false,
                                  })
                                }
                              >
                                <UserCog className="w-3.5 h-3.5 mr-1" />
                                {u.role === 'organizer' ? 'Make User' : 'Make Organizer'}
                              </Button>
                              {u.isActive ? (
                                <Button
                                  variant="danger"
                                  size="sm"
                                  onClick={() =>
                                    setDialogState({
                                      open: true,
                                      mode: 'suspend',
                                      user: u,
                                      nextRole: null,
                                      submitting: false,
                                    })
                                  }
                                >
                                  <UserX className="w-3.5 h-3.5 mr-1" />
                                  Suspend
                                </Button>
                              ) : (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() =>
                                    setDialogState({
                                      open: true,
                                      mode: 'reactivate',
                                      user: u,
                                      nextRole: null,
                                      submitting: false,
                                    })
                                  }
                                >
                                  <UserCheck className="w-3.5 h-3.5 mr-1" />
                                  Reactivate
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards (Matches admin_management_cards_mobile) */}
            <div className="md:hidden space-y-3">
              {users.map((u) => (
                <div
                  key={u._id}
                  className="p-4 rounded-xl bg-light-surface border border-light-outline-variant space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-primary-20 truncate">{u.fullName}</p>
                      <p className="text-xs text-primary-40 truncate">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge value={u.role} />
                      <StatusBadge value={u.isActive ? 'active' : 'suspended'} />
                    </div>
                  </div>
                  <p className="text-xs text-primary-30">City: {u.city || 'Not specified'}</p>
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-light-outline-variant/60">
                    <Button variant="outline" size="sm" onClick={() => handleOpenDetails(u._id)}>
                      <Eye className="w-3.5 h-3.5 mr-1" />
                      View
                    </Button>
                    {u.role !== 'admin' && u._id !== currentUser?._id && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setDialogState({
                              open: true,
                              mode: 'role',
                              user: u,
                              nextRole: u.role === 'organizer' ? 'user' : 'organizer',
                              submitting: false,
                            })
                          }
                        >
                          <UserCog className="w-3.5 h-3.5 mr-1" />
                          {u.role === 'organizer' ? 'Make User' : 'Make Organizer'}
                        </Button>
                        {u.isActive ? (
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() =>
                              setDialogState({
                                open: true,
                                mode: 'suspend',
                                user: u,
                                nextRole: null,
                                submitting: false,
                              })
                            }
                          >
                            <UserX className="w-3.5 h-3.5 mr-1" />
                            Suspend
                          </Button>
                        ) : (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              setDialogState({
                                open: true,
                                mode: 'reactivate',
                                user: u,
                                nextRole: null,
                                submitting: false,
                              })
                            }
                          >
                            <UserCheck className="w-3.5 h-3.5 mr-1" />
                            Reactivate
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <PaginationBar
              pagination={pagination}
              onPageChange={(nextPage) => setFilters((prev) => ({ ...prev, page: nextPage }))}
            />
          </>
        )}
      </Card>

      {/* Account Detail Modal */}
      {selectedDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary-20/50 backdrop-blur-sm p-4">
          <div className="bg-light-surface-container rounded-2xl border border-light-outline-variant shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-light-outline-variant flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-primary-20">Account Details</h3>
              <button
                type="button"
                onClick={() => setSelectedDetails(null)}
                className="p-1.5 rounded-lg text-primary-40 hover:text-primary-20 hover:bg-light-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 max-h-[75vh] overflow-y-auto">
              {detailsLoading || selectedDetails.loading ? (
                <LoadingState message="Loading account details..." />
              ) : (
                <div className="space-y-4 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-lg font-bold text-primary-20">
                        {selectedDetails.user?.fullName}
                      </p>
                      <p className="text-primary-40">{selectedDetails.user?.email}</p>
                    </div>
                    <div className="flex gap-1.5">
                      <StatusBadge value={selectedDetails.user?.role} />
                      <StatusBadge
                        value={selectedDetails.user?.isActive ? 'active' : 'suspended'}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 bg-light-surface p-3.5 rounded-xl border border-light-outline-variant text-xs">
                    <div>
                      <p className="text-primary-40">City</p>
                      <p className="font-semibold text-primary-20">
                        {selectedDetails.user?.city || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-primary-40">Joined</p>
                      <p className="font-semibold text-primary-20">
                        {formatDate(selectedDetails.user?.createdAt)}
                      </p>
                    </div>
                    <div>
                      <p className="text-primary-40">Bookings</p>
                      <p className="font-semibold text-primary-20">
                        {selectedDetails.activitySummary?.bookingsCount ?? 0}
                      </p>
                    </div>
                    <div>
                      <p className="text-primary-40">Hosted Events</p>
                      <p className="font-semibold text-primary-20">
                        {selectedDetails.activitySummary?.hostedEventsCount ?? 0}
                      </p>
                    </div>
                  </div>
                  {selectedDetails.user?.bio && (
                    <div>
                      <p className="text-xs font-semibold uppercase text-primary-40 mb-1">Bio</p>
                      <p className="text-primary-30">{selectedDetails.user.bio}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Suspend / Reactivate / Role Confirmation */}
      <ConfirmDialog
        isOpen={dialogState.open}
        targetSummary={
          dialogState.user
            ? {
                name: dialogState.user.fullName,
                detail: `${dialogState.user.email} · Current role: ${dialogState.user.role} (${
                  dialogState.user.isActive ? 'Active' : 'Suspended'
                })`,
                actionSummary:
                  dialogState.mode === 'suspend'
                    ? 'Suspend account and revoke active sessions'
                    : dialogState.mode === 'role'
                      ? `Update role from "${dialogState.user.role}" to "${dialogState.nextRole}"`
                      : 'Reactivate suspended account',
              }
            : null
        }
        title={
          dialogState.mode === 'suspend'
            ? `Suspend ${dialogState.user?.fullName}?`
            : dialogState.mode === 'role'
              ? `Change role for ${dialogState.user?.fullName} to "${dialogState.nextRole}"?`
              : `Reactivate ${dialogState.user?.fullName}?`
        }
        description={
          dialogState.mode === 'suspend'
            ? 'Suspending this account will immediately block sign-in and invalidate authenticated requests until reactivated.'
            : dialogState.mode === 'role'
              ? dialogState.nextRole === 'organizer'
                ? 'Promoting this account grants permission to create and manage hobby events and scan attendee QR tickets.'
                : 'Changing this account back to standard user revokes organizer event creation permissions.'
              : 'Reactivating this account restores normal login and booking access.'
        }
        confirmLabel={
          dialogState.mode === 'suspend'
            ? 'Suspend Account'
            : dialogState.mode === 'role'
              ? `Confirm ${dialogState.nextRole === 'organizer' ? 'Promotion' : 'Role Change'}`
              : 'Reactivate Account'
        }
        confirmVariant={dialogState.mode === 'suspend' ? 'danger' : 'primary'}
        showReason
        requireReason={dialogState.mode === 'suspend'}
        reasonPlaceholder={
          dialogState.mode === 'suspend'
            ? 'Explain why this account is being suspended...'
            : dialogState.mode === 'role'
              ? 'Optional audit note for role update...'
              : 'Optional note for reactivation audit log...'
        }
        loading={dialogState.submitting}
        onConfirm={handleConfirmAction}
        onClose={() =>
          setDialogState({
            open: false,
            mode: null,
            user: null,
            nextRole: null,
            submitting: false,
          })
        }
      />
    </div>
  );
}
