import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { requireAdmin } from '../middlewares/role.middleware.js';
import {
  validateRequest,
  validateQuery,
  validateObjectId,
} from '../middlewares/validate.middleware.js';
import {
  adminUsersQuerySchema,
  adminSuspendUserSchema,
  adminOptionalReasonSchema,
  adminRequiredReasonSchema,
  adminEventsQuerySchema,
  adminBookingsQuerySchema,
  adminReportsQuerySchema,
  adminReviewReportSchema,
  adminModerationLogsQuerySchema,
  adminUpdateRoleSchema,
  adminOrganizerApplicationsQuerySchema,
} from '../validators/admin.validator.js';
import { adminFeedbackQuerySchema } from '../validators/feedback.validator.js';
import {
  adminTwoFactorSetupSchema,
  adminTwoFactorCodeSchema,
  adminTwoFactorDisableSchema,
} from '../validators/auth.validator.js';

const router = Router();

// Enforce JWT authentication and admin role on every admin route
router.use(authenticate, requireAdmin);

// Dashboard Overview
router.get('/stats', AdminController.getDashboardStats);

// User Management
router.get('/users', validateQuery(adminUsersQuerySchema), AdminController.listUsers);
router.get('/users/:userId', validateObjectId('userId'), AdminController.getUserDetails);
router.patch(
  '/users/:userId/suspend',
  validateObjectId('userId'),
  validateRequest(adminSuspendUserSchema),
  AdminController.suspendUser
);
router.patch(
  '/users/:userId/reactivate',
  validateObjectId('userId'),
  validateRequest(adminOptionalReasonSchema),
  AdminController.reactivateUser
);
router.patch(
  '/users/:userId/role',
  validateObjectId('userId'),
  validateRequest(adminUpdateRoleSchema),
  AdminController.updateUserRole
);

// Organizer Management & Applications
router.get('/organizers', validateQuery(adminUsersQuerySchema), AdminController.listOrganizers);
router.get(
  '/organizer-applications',
  validateQuery(adminOrganizerApplicationsQuerySchema),
  AdminController.listOrganizerApplications
);
router.patch(
  '/organizer-applications/:applicationId/approve',
  validateObjectId('applicationId'),
  validateRequest(adminOptionalReasonSchema),
  AdminController.approveOrganizerApplication
);
router.patch(
  '/organizer-applications/:applicationId/reject',
  validateObjectId('applicationId'),
  validateRequest(adminRequiredReasonSchema),
  AdminController.rejectOrganizerApplication
);

// Event Management & Approvals
router.get('/events', validateQuery(adminEventsQuerySchema), AdminController.listEvents);
router.get('/events/:eventId', validateObjectId('eventId'), AdminController.getEventDetails);
router.patch(
  '/events/:eventId/approve',
  validateObjectId('eventId'),
  validateRequest(adminOptionalReasonSchema),
  AdminController.approveEvent
);
router.patch(
  '/events/:eventId/reject',
  validateObjectId('eventId'),
  validateRequest(adminRequiredReasonSchema),
  AdminController.rejectEvent
);
router.patch(
  '/events/:eventId/cancel',
  validateObjectId('eventId'),
  validateRequest(adminRequiredReasonSchema),
  AdminController.cancelEvent
);

// Reports & Moderation Audit Logs
router.get('/reports', validateQuery(adminReportsQuerySchema), AdminController.listReports);
router.patch(
  '/reports/:reportId/review',
  validateObjectId('reportId'),
  validateRequest(adminReviewReportSchema),
  AdminController.reviewReport
);
router.get(
  '/moderation-logs',
  validateQuery(adminModerationLogsQuerySchema),
  AdminController.listModerationLogs
);

// Booking Management
router.get('/bookings', validateQuery(adminBookingsQuerySchema), AdminController.listBookings);
router.get(
  '/bookings/:bookingId',
  validateObjectId('bookingId'),
  AdminController.getBookingDetails
);
router.patch(
  '/bookings/:bookingId/cancel',
  validateObjectId('bookingId'),
  validateRequest(adminRequiredReasonSchema),
  AdminController.cancelBooking
);

// Post-Event Feedback (Admin Review)
router.get('/feedback', validateQuery(adminFeedbackQuerySchema), AdminController.listFeedback);

// Admin Security: 2FA & Session Management
router.get('/security/2fa/status', AdminController.getTwoFactorStatus);
router.post('/security/2fa/setup', validateRequest(adminTwoFactorSetupSchema), AdminController.setupTwoFactor);
router.post('/security/2fa/enable', validateRequest(adminTwoFactorCodeSchema), AdminController.enableTwoFactor);
router.post('/security/2fa/disable', validateRequest(adminTwoFactorDisableSchema), AdminController.disableTwoFactor);
router.post(
  '/security/2fa/recovery-codes/regenerate',
  validateRequest(adminTwoFactorDisableSchema),
  AdminController.regenerateRecoveryCodes
);
router.get('/security/session', AdminController.getSessionStatus);
router.post('/security/session/extend', AdminController.extendSession);

export default router;
