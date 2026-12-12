# VibeMeet — Complete Frontend–Backend Integration Gap Audit

**Audit Date:** 2026-12-12  
**Audit Mode:** Strictly read-only inspection across `frontend/`, `backend/`, and MongoDB (`hobby_dating_app` read checks). No source code or database records were modified.

---

## A. Executive Summary

- **Total features audited:** **39** (spanning Public/Auth, Member, Organizer, Admin, and Infrastructure workflows across 26 frontend App Router routes, 10 backend `/api/*` route modules + Socket.io, and 11 service files).
- **Fully integrated features:** **22**
  - Homepage Discovery (`/`), Registration & Deferred Cloudinary Photo Upload (`/register`), Forgot/Reset Password (`/forgot-password`, `/reset-password`), Public Event Discovery (`/events`), Event Details View (`/events/[eventId]`), Free Event Booking & Cancellation, QR Check-In Pass Modal (`/dashboard`), Profile Overview & Editing (`/profile`), Privacy Settings, 24h Mixer & Private Tagging (`/events/[eventId]/mixer`), Mutual Match Reveal & Matches List (`/matches`), Private Chat & Socket.io (`/chat`), In-App Notifications (`NotificationBell.js`, `/notifications`), Organizer Studio Event Lifecycle (`/organizer`), Organizer Attendee Roster & QR Scanner (`/organizer/events/[eventId]`), Admin Overview (`/admin`), Admin User Management (`/admin/users`), Admin Organizers (`/admin/organizers`), Admin Applications (`/admin/applications`), Admin Event Moderation (`/admin/events`), Admin Moderation Logs (`/admin/logs`), and Admin Profile/Password Settings (`/admin/settings`).
- **Frontend-only features (Static UI / No Backend API Required):** **1**
  - `/safety` static Community Safety Guidelines page (informational only; missing navigation links from `Navbar.js` / `Footer.js`, no support ticket backend).
- **Backend-only features (No Frontend Screen or Action):** **5**
  - Simulated Payment Checkout & Transaction History (`payment.routes.js`), Email Verification (`POST /api/auth/verify-email`, `POST /api/auth/resend-verification`), Public Member Profile Lookup (`GET /api/users/:userId/public`), Match Detail & Redundant User/Admin Routes (`GET /api/mixer/matches/:matchId`, `PATCH /api/users/:userId/role`, `GET /api/users/admin-test`), and Operational Health Checks (`/api/health*`).
- **Partially integrated features:** **7**
  - User Blocking (`POST /api/users/block` unused), Member Password Change (`PATCH /api/auth/password` admin-only UI), Message-Level Reporting (`targetType: 'message'` backend-only), Account Deactivation UX & `/login` query notices, Admin Bookings refund/payment column visibility, Pending Event Admin Notifications, and Dashboard booking pagination / SPA `disconnectSocket()` cleanup.
- **Broken integrations:** **2**
  1. **Paid Event Booking & Payment Checkout (`P0`):** Booking any event with `price > 0` creates a `pending_payment` booking, locks `Event.bookedCount += 1`, and returns `requiresPayment: true`, yet the frontend ignores `requiresPayment`, shows `"Spot Confirmed"` immediately, drops `pending_payment` bookings from `/dashboard` and `checkUserBooking()`, and provides zero payment UI.
  2. **Organizer Approval Auth Context Refresh (`P1`):** `frontend/src/app/(main)/become-organizer/page.js:24,62` calls `await checkAuth()` from `useAuth()`, which actually exports `refreshUser` (`AuthContext.js:99`), throwing `TypeError: checkAuth is not a function` when an approved applicant revisits `/become-organizer` with stale `role: 'user'`.
- **Unimplemented on both Frontend & Backend:** **2**
  - Post-Meetup Feedback & Star Ratings (`post_meetup_feedback_*` Stitch reference screens) and Admin 2FA / Session Timeout Controls (`admin_settings` Stitch reference toggles).
- **Unverified / Verification Coverage Note:**
  - `npm test` in `backend/` (26 Vitest files, 291 `it`/`test` blocks) failed to initialize in this environment (`TypeError: Cannot read properties of undefined (reading 'config')` under `vitest v5.1.0`), so automated backend test execution is **unverified**.
  - `frontend/package.json` contains no automated unit/E2E test script (`dev`, `build`, `start` only). `npm run build` passes cleanly (`26 / 26` routes) and SSR `next start` smoke checks return `HTTP 200` on all 26 routes, while live interactive browser sessions (`chrome_devtools` inactive) were **not** run. Direct `node` / `supertest` spot checks verified `/api/auth/login`, `/api/admin/stats`, RBAC `403`, `/api/events`, and `seedAdminAccount`.

---

## B. Frontend → Backend Gaps

| Feature | Frontend Status | Backend Status | Integration Status | Evidence | Required Fix |
|---|---|---|---|---|---|
| **Paid Event Checkout (`price > 0`)** | Calls `POST /api/bookings/:eventId`, treats every `201` response as confirmed, filters `getMyBookings` by `status: 'confirmed'` on event details and `confirmed`/`cancelled` on dashboard | Implemented checkout split (`BookingService.createBookingCheckout` returns `status: 'pending_payment'`, `requiresPayment: true`, `payment` order; `/api/payments/*` handles `initiate`, `process`, `my-transactions`) | **Broken** | `frontend/src/app/(main)/events/[eventId]/page.js:76,103-110`; `frontend/src/app/(main)/dashboard/page.js:138-149`; `backend/src/services/booking.service.js:127-132,243-265`; `backend/src/controllers/booking.controller.js:13-29` | Create `frontend/src/services/payment.service.js`; render simulated checkout modal when `requiresPayment === true`; include `pending_payment` state in `events/[eventId]` and `/dashboard` with Pay Now / Cancel options. |
| **Organizer Approval Role Sync** | `/become-organizer` attempts to refresh auth context after spotting `latestApplication.status === 'approved'` | `PATCH /api/admin/organizer-applications/:id/approve` updates DB `role: 'organizer'` | **Broken** | `frontend/src/app/(main)/become-organizer/page.js:24,61-63` calls `checkAuth()`, whereas `frontend/src/context/AuthContext.js:91-100` exports `refreshUser` | Replace `checkAuth` with `refreshUser` in `become-organizer/page.js` (`const { user, refreshUser } = useAuth(); ... await refreshUser();`). |
| **Account Deactivation Self-Reactivation Copy & Redirect Flags** | `AccountSafetyModal` states profile stays hidden *"until you reactivate it"* and redirects to `/login?deactivated=true` / `/login?deleted=true` | `AuthService.login()` blocks `!user.isActive` with `403 'Account is deactivated. Please contact support.'`; no self-reactivate API exists (`PATCH /api/admin/users/:id/reactivate` only) | **Inconsistent / Partial** | `frontend/src/components/profile/AccountSafetyModal.js:37,59,90-92`; `frontend/src/app/(auth)/login/page.js:16` (only reads `?redirect`); `backend/src/services/auth.service.js:135-139` | Update deactivation modal copy to state admin/support reactivation is required (or add an authenticated self-reactivation flow), and render confirmation banners on `/login` for `?deactivated=true` and `?deleted=true`. |
| **SPA Logout Socket Cleanup** | `logout()` clears `token` & `user` in `AuthContext` without calling `disconnectSocket()` | `AuthController.logout` disconnects server-side sockets when JWT is valid | **Partial** | `frontend/src/services/socket.service.js:40-44` (`disconnectSocket` exported, never imported); `frontend/src/context/AuthContext.js:71-82` | Call `disconnectSocket()` inside `AuthContext.logout()` and `AccountSafetyModal` handlers so in-memory Socket.io instances never persist across user switches. |
| **Dashboard Booking List Cap (`limit: 50`)** | Hardcodes `eventService.getMyBookings({ limit: 50 })` with no pagination UI | `GET /api/bookings/my-bookings` supports `page` and `limit` pagination | **Partial** | `frontend/src/app/(main)/dashboard/page.js:59`; `backend/src/controllers/booking.controller.js:61-72` | Add pagination or load-more controls for users with > 50 historical bookings. |
| **Event Organizer Avatar Display** | Shows initial-letter circle (`O`) in mobile/desktop host cards even when `organizer.profilePicture` exists | `GET /api/events/:eventId` populates `organizer` with `fullName profilePicture city` | **Minor UI Gap** | `frontend/src/app/(main)/events/[eventId]/page.js:475-477,511-513`; `backend/src/services/event.service.js:182-184` | Render `organizer.profilePicture` when non-null with existing initial fallback. |
| **Attendee Roster Search Scope** | Search bar on `/organizer/events/[eventId]` filters client-side over `limit: 20` current page only | `GET /api/events/:eventId/attendees` (`attendeesQuerySchema`) supports `page` and `limit` only (`search` param not implemented) | **Partial** | `frontend/src/app/(main)/organizer/events/[eventId]/page.js:66,227-240`; `backend/src/validators/event.validator.js:204-207` | Add server-side `search` filter to `attendeesQuerySchema` & `EventService.getEventAttendees`, and pass it from `/organizer/events/[eventId]`. |
| **Safety Guidelines Discoverability** | `/safety` page exists with static 5-section guide | No backend needed; `/login` & `/register` link to `/safety`, while `Navbar.js` & `Footer.js` do not | **Frontend-Only / Minor Gap** | `frontend/src/app/(main)/safety/page.js`; `frontend/src/components/layout/Footer.js:20-58` | Add a `/safety` link to `Footer.js` (and optionally `Navbar.js`). |
| **Post-Meetup Feedback & Admin 2FA / Session Timeout** | Intentionally omitted (Stitch reference only) | Not implemented in backend | **Missing (Both Sides)** | `frontend/docs/stitch-integration/06_MISSING_DESIGNS_AND_GAPS.md:38-39` | Out of scope unless Feedback / 2FA backend specs are approved first. |

---

## C. Backend → Frontend Gaps

| Feature / API | Backend Status | Frontend Status | Missing UI / Action | Evidence | Required Fix |
|---|---|---|---|---|---|
| **Payment Initiation, Processing & History** (`POST /api/payments/bookings/:bookingId/initiate`, `POST /api/payments/:transactionId/process`, `GET /api/payments/my-transactions`, `GET /api/payments/:transactionId`) | Implemented with `PaymentTransaction` model, idempotency keys, `DummyPaymentProvider`, simulated refunds, and notifications | **Completely Absent** (`payment.service.js` does not exist) | Paid checkout modal (simulate success/failure/cancel) and user transaction/refund history view | `backend/src/routes/payment.routes.js:19-49`; `backend/src/services/payment.service.js` | Add `payment.service.js`, integrate checkout into `events/[eventId]` & `/dashboard`, and add a Payment History view. |
| **Email Verification** (`POST /api/auth/verify-email`, `POST /api/auth/resend-verification`) | Implemented (`AuthService.register()` dispatches `${CLIENT_URL}/verify-email?token=...`; single-use SHA-256 token) | **Completely Absent** (`(auth)/verify-email/page.js` missing → **404** when email link is clicked) | Verification landing page (`/verify-email`), verification badge + `Resend Verification Email` button on `/profile` | `backend/src/services/auth.service.js:91,347`; `backend/src/routes/auth.routes.js:51-64`; `frontend/src/services/auth.service.js` | Create `frontend/src/app/(auth)/verify-email/page.js`, add `verifyEmail`/`resendVerification` to `auth.service.js`, and surface verification status on `/profile`. |
| **User Blocking Action** (`POST /api/users/block`) | Implemented (`BlockService`, enforced across chat, mixer, and public profile) | Unblock UI (`GET /users/blocked`, `DELETE /block/:id`) works on `/profile`, but `userService.blockUser` is **unused** | In-context **"Block User"** action on `/chat` header, `/matches` cards, `/events/[eventId]/mixer` attendee cards, or host card | `backend/src/routes/user.routes.js:42-50`; `frontend/src/services/user.service.js:65-67` | Add confirmation-protected Block User actions in `/chat`, `/matches`, and `/events/[eventId]/mixer`. |
| **Member Password Change** (`PATCH /api/auth/password`) | Implemented (`AuthController.changePassword`, token revocation via `tokenVersion += 1`) | Used only on `/admin/settings`; **absent for normal members & organizers** | "Change Password" section in `/profile` (Security / Account Safety tab) | `backend/src/routes/auth.routes.js:31-36`; `frontend/src/app/admin/settings/page.js:70`; `frontend/src/app/(main)/profile/page.js` | Add a Change Password form inside `/profile` calling `authService.changePassword()`. |
| **Message Reporting** (`POST /api/reports` with `targetType: 'message'`) | Implemented (`createReportSchema` & `ReportService` validate chat conversation participation and target message) | `ReportModal` supports `event` and `user` only; `/chat` renders no Report button | Message / conversation report trigger in `/chat` + `message` presets in `ReportModal.js` | `backend/src/validators/report.validator.js:8-31`; `frontend/src/components/common/ReportModal.js:8-21,83`; `frontend/src/app/(main)/chat/page.js` | Add `Report Message` action on received messages in `/chat` and support `targetType === 'message'` in `ReportModal.js`. |
| **Public Member Profile** (`GET /api/users/:userId/public`) | Implemented (`UserService.getPublicProfile` enforces `profileVisibility`, `showCity`, `showInterests`, and blocks) | `userService.getPublicProfile` is **unused** | Public member profile modal/drawer or `/users/[userId]` page from matches/mixer/chat/host cards | `backend/src/routes/user.routes.js:74`; `frontend/src/services/user.service.js:51-53` | Add clickable profile sheet/modal or route calling `userService.getPublicProfile(userId)`. |
| **Admin Booking Payment & Refund Fields** (`GET /api/admin/bookings`, `GET /api/admin/bookings/:id`, `PATCH /api/admin/bookings/:id/cancel`) | Returns `paymentStatus`, `amountPaid`, `refundStatus`, and triggers `PaymentService.processSimulatedRefundForBooking` on cancel | Table/modal omit payment & refund columns; top notice inaccurately suggests refunds are not processed | Display `paymentStatus`, `amountPaid`, and `refundStatus` columns/cards and align notice copy with backend | `backend/src/services/admin.service.js:787-804`; `frontend/src/app/admin/bookings/page.js:130-133,220-305` | Render payment & refund fields in `/admin/bookings` list & detail modal and update notice text. |
| **Pending Event Notifications for Admins** | `EventService.createEvent` / `updateEvent` saves `status: 'pending'` without calling `NotificationService.safeNotifyAdmins` (unlike applications & reports) | `/admin` fetches pending count on load, but bell doesn't alert admins in real time when organizers submit events | Backend admin notification emission on event submission | `backend/src/services/event.service.js:76-99`; `backend/src/services/organizer-application.service.js:73`; `backend/src/services/report.service.js:136` | Emit `NotificationService.safeNotifyAdmins` (linking to `/admin/events?status=pending`) when events transition to `'pending'`. |
| **Unused Legacy/Helper APIs** (`GET /api/mixer/matches/:matchId`, `PATCH /api/users/:userId/role`, `GET /api/users/admin-test`) | Endpoints exist | `mixerService.getMatchById` unused (`/matches` uses list); admin console uses `/api/admin/users/:id/role` & `/api/admin/stats` instead | No critical gap (cleanup/optional match detail view) | `backend/src/routes/mixer.routes.js:29`; `backend/src/routes/user.routes.js:82-92`; `frontend/src/services/mixer.service.js:35` | Keep `/api/mixer/matches/:matchId` for deep links; consider deprecating redundant `/api/users/:userId/role` & `/api/users/admin-test` if unused. |
| **Health / Readiness Endpoints** (`GET /api/health`, `/health/ready`, `/health/live`) | Implemented for deployment orchestration | No frontend screen (expected for ops endpoints) | None required | `backend/src/routes/health.routes.js:6-8` | Operational endpoints only; keep as-is. |

---

## D. Broken or Inconsistent Integrations

1. **Paid Event Checkout Desynchronization (`P0`):**
   - **Mismatch:** `POST /api/bookings/:eventId` (`BookingController.createBooking`) creates `status: 'pending_payment'` when `event.price > 0` and reserves capacity (`bookedCount += 1`), returning `{ booking, requiresPayment: true, payment }`.
   - **Frontend Fault:** `events/[eventId]/page.js:103-110` ignores `requiresPayment` and displays `"Your spot is confirmed!"` + `"Spot Confirmed"` badge; `checkUserBooking()` (`events/[eventId]/page.js:76`) queries `{ status: 'confirmed' }` only, so refreshing loses the unpaid reservation state; `dashboard/page.js:138-149` filters tabs strictly by `'confirmed'` and `'cancelled'`, hiding `pending_payment` bookings completely while leaving event capacity reduced.
2. **Invalid `checkAuth` Method Call in Organizer Application (`P1`):**
   - **Mismatch:** `frontend/src/app/(main)/become-organizer/page.js:24,62` calls `checkAuth()` on `useAuth()`, but `AuthContext.js:99` exposes `refreshUser: checkAuth` (key is `refreshUser`, not `checkAuth`). Throws `TypeError` when an approved organizer opens `/become-organizer`.
3. **Broken Email Verification Landing URL (`P1`):**
   - **Mismatch:** `AuthService.register()` & `AuthService.resendVerificationEmail()` generate `${CLIENT_URL}/verify-email?token=...`, which matches no Next.js App Router route (`/verify-email` → **404 Not Found**).
4. **Notification Icon Fallback Coverage (`P3`):**
   - **Mismatch:** `NotificationBell.js:20-41` and `notifications/page.js:27-69` handle 8 notification types in their `switch`, while backend `NOTIFICATION_TYPES` emits 16 types (`new_message`, `event_updated`, `booking_checked_in`, `mixer_unlocked`, `account_welcome`, etc. fall back to generic bell — routing via `notif.link` still works properly, and `/chat` consumes `?conversationId=...` emitted by `chat.service.js:358`).
5. **Deactivation Copy vs Backend Authorization (`P2`):**
   - **Mismatch:** `AccountSafetyModal.js:91-92` tells users deactivation persists *"until you reactivate it"*, while `AuthService.login()` returns `403` and no self-reactivation endpoint exists. Plus `AccountSafetyModal.js` navigates to `/login?deactivated=true` / `?deleted=true`, which `/login/page.js` does not read.
6. **Admin Bookings Refund Notice & Missing Payment Columns (`P2`):**
   - **Mismatch:** `admin/bookings/page.js:130-133` omits `paymentStatus`, `amountPaid`, and `refundStatus` returned by `AdminService` (`admin.service.js:787-804`) and displays outdated manual/non-refund text.
7. **SPA Socket Instance Lifecycle Across Logout (`P2`):**
   - **Mismatch:** `frontend/src/services/socket.service.js:40` defines `disconnectSocket()`, which is never called on logout in `AuthContext.js` or `AccountSafetyModal.js`.

---

## E. Workflow Verification Matrix

*Legend:* **Code-Verified** = traced end-to-end across frontend UI, service payload, backend validator/route/controller/service/model; **Direct Test/HTTP Check** = executed in live `node`/`supertest`/build verification; **Browser UI Verified** = verified interactively in browser (none run in this environment because `chrome_devtools` is inactive and Vitest failed bootstrap).

| User Journey | Frontend UI & State | Backend Route & Persistence | Code Parity | Runtime Verification Status | Notes / Blocking Issues |
|---|---|---|---|---|---|
| **Discovery (`/`, `/events`)** | Implemented | `GET /api/events` | Matched | `next build` + live SSR `200` + Supertest `GET /api/events` `200` | Displays approved future (`published`) events cleanly; empty DB/pending-only shows proper EmptyState |
| **Event Details (`/events/[eventId]`)** | Implemented | `GET /api/events/:eventId` | Matched | `next build` + SSR `200` | Verified category WebP fallback + organizer `Report` triggers |
| **Register & Photo Upload (`/register`)** | Implemented | `POST /api/auth/register`, `POST /api/users/profile/photo` | Matched | `next build` + SSR `200` | 18+ validation, deferred Cloudinary upload with retry notice; verification email link lands on 404 |
| **Login & Role Redirect (`/login`)** | Implemented | `POST /api/auth/login`, `GET /api/auth/me` | Matched | Supertest `POST /api/auth/login` `200` (admin role) + `next build` | Redirects admin → `/admin`, others → `/events`; misses `?deactivated`/`?deleted` banners |
| **Forgot & Reset Password** | Implemented | `POST /api/auth/forgot-password`, `/reset-password` | Matched | `next build` + SSR `200` | `?token=` parsed cleanly with manual fallback |
| **Email Verification** | **Missing UI** | `POST /api/auth/verify-email`, `/resend-verification` | **Broken Link** | Code inspection | Email URL `/verify-email?token=...` hits 404 |
| **Free Event Booking & Cancel** | Implemented | `POST /api/bookings/:eventId`, `DELETE /api/bookings/:bookingId` | Matched | `next build` + code trace | Atomic capacity + checkedIn/started cancellation blocks match backend |
| **Paid Event Checkout (`price > 0`)** | **Missing Checkout** | `BookingService.createBookingCheckout`, `payment.routes.js` | **Broken** | Code inspection | Frontend misreports `pending_payment` as `"Spot Confirmed"` & hides unpaid booking |
| **QR Ticket & Organizer Check-In** | Implemented | `GET /api/bookings/:id/ticket`, `POST /api/events/:id/check-in` | Matched | `next build` + code trace | Supports JSON QR payload & 16-char code; roster search limited to current 20-row page |
| **24h Mixer & Mutual Match** | Implemented | `GET/POST /api/mixer/*` | Matched | `next build` + code trace | Countdown, one-way tag privacy, and reveal modal match backend; `getMatchById` unused |
| **Real-Time Private Chat** | Implemented | `conversations` REST + `socket/index.js` | Matched | `next build` + code trace | REST & all 10 Socket.io events match; `disconnectSocket` not called on logout; no Block/Report in chat |
| **Notifications (Bell + `/notifications`)** | Implemented | `GET/PATCH/DELETE /api/notifications*` | Matched | `next build` + code trace | Unread badge, mark-read, delete, pagination, and `notif.link` navigation match |
| **Profile, Privacy, Unblock & Account Safety** | Implemented (mostly) | `/api/users/*` | Partial | `next build` + code trace | Partial privacy & unblock work; missing Change Password, Block trigger, & self-reactivation clarification |
| **Safety Reporting (`/dashboard`, `ReportModal`)** | Implemented (`event`/`user`) | `POST /api/reports`, `GET /api/reports/my-reports` | Partial | `next build` + code trace | `targetType: 'message'` backend-only |
| **Organizer Application (`/become-organizer`)** | Buggy role refresh | `POST/GET /api/organizer-applications*` | **Broken call** | `next build` + code trace | Calls `checkAuth()` instead of `refreshUser()` on approval |
| **Organizer Studio (`/organizer`)** | Implemented | `/api/events*` | Matched | `next build` + isolated Node `createEvent` check | Pending confirmation & admin-only review link implemented; no admin bell alert when submitted |
| **Admin Console (All 9 `/admin/**` routes)** | Implemented | `/api/admin/*` | Matched (mostly) | `next build` + SSR `200` + Supertest `/api/admin/stats` (`200` admin / `403` member) | `/admin/bookings` omits payment/refund details; `profilePicture` mismatch resolved |

---

## F. Prioritized Remaining Work

### P0 — Critical Workflow Failure / Data Consistency Risk
1. **Integrate Paid Event Checkout & `pending_payment` Lifecycle**
   - **Side:** Frontend only (backend `BookingService` + `payment.routes.js` already complete).
   - **Files:** `frontend/src/services/payment.service.js` (new), `frontend/src/app/(main)/events/[eventId]/page.js`, `frontend/src/app/(main)/dashboard/page.js`.
   - **Expected Behavior:** Booking a paid event (`requiresPayment === true`) opens a simulated checkout modal (`initiate` → `process` with Success/Failure/Cancel states) before showing `"Spot Confirmed"` or issuing a QR ticket; `/events/[eventId]` and `/dashboard` clearly surface `pending_payment` reservations so users can either complete payment or cancel to release `Event.bookedCount`.
   - **Dependencies:** Backend `/api/payments/*` & `BookingService.createBookingCheckout`.

### P1 — Core Functionality Broken or Unavailable
2. **Fix `checkAuth` → `refreshUser` Typo in Organizer Application**
   - **Side:** Frontend only.
   - **Files:** `frontend/src/app/(main)/become-organizer/page.js` (lines 24 & 62).
   - **Expected Behavior:** Revisiting `/become-organizer` after admin approval cleanly refreshes the user's client auth state to `role: 'organizer'` without throwing `TypeError`.
   - **Dependencies:** `AuthContext.js` (`refreshUser`).
3. **Implement Email Verification Page & Profile Trigger (`/verify-email`)**
   - **Side:** Frontend only.
   - **Files:** `frontend/src/services/auth.service.js`, `frontend/src/app/(auth)/verify-email/page.js` (new), `frontend/src/app/(main)/profile/page.js`.
   - **Expected Behavior:** Links emailed by `AuthService.register()` and `resendVerificationEmail()` land on a valid `/verify-email?token=...` screen calling `POST /api/auth/verify-email`; unverified users see verification status and a working `Resend Verification Email` action on `/profile`.
   - **Dependencies:** Existing backend `POST /api/auth/verify-email` & `/resend-verification`.
4. **Restore Automated Test Suite Execution**
   - **Side:** Backend test runner configuration (+ optional frontend tests).
   - **Files:** `backend/package.json`, `backend/tests/*` (investigate `vitest v5.1.0` `TypeError: Cannot read properties of undefined (reading 'config')` bootstrap failure).
   - **Expected Behavior:** `npm test` in `backend/` executes all 26 test files reliably before shipping P0/P1 fixes.

### P2 — Incomplete User-Facing Integration & Moderation Clarity
5. **Expose `Block User` and `Report Message` Actions in Social UI**
   - **Side:** Frontend only.
   - **Files:** `frontend/src/app/(main)/chat/page.js`, `frontend/src/app/(main)/matches/page.js`, `frontend/src/app/(main)/events/[eventId]/mixer/page.js`, `frontend/src/components/common/ReportModal.js`.
   - **Expected Behavior:** Members can block users (`POST /api/users/block`) from Chat/Matches/Mixer and report abusive chat messages (`targetType: 'message'`) directly via `ReportModal.js`.
6. **Add Member Password Change UI on `/profile` Security Tab**
   - **Side:** Frontend only.
   - **Files:** `frontend/src/app/(main)/profile/page.js`, `frontend/src/components/profile/AccountSafetyModal.js` (or dedicated password section reusing `authService.changePassword`).
   - **Expected Behavior:** Standard members and organizers can change passwords (`PATCH /api/auth/password`) from `/profile` instead of relying solely on admin settings or password reset.
7. **Clear Socket Instance on Logout & Align Deactivation / Login Status UX**
   - **Side:** Frontend only.
   - **Files:** `frontend/src/context/AuthContext.js`, `frontend/src/components/profile/AccountSafetyModal.js`, `frontend/src/app/(auth)/login/page.js`.
   - **Expected Behavior:** `logout()` calls `disconnectSocket()`; `AccountSafetyModal` accurately informs users that account reactivation requires contacting support/admin; `/login` shows confirmation banners when redirected with `?deactivated=true` or `?deleted=true`.
8. **Expose Payment & Simulated Refund Status on Admin Bookings**
   - **Side:** Frontend only.
   - **Files:** `frontend/src/app/admin/bookings/page.js`.
   - **Expected Behavior:** Admin bookings table & detail modal display `paymentStatus`, `amountPaid`, and `refundStatus`, with banner copy matching `PaymentService.processSimulatedRefundForBooking`.
9. **Add Public Member Profile View (`GET /api/users/:userId/public`)**
   - **Side:** Frontend only.
   - **Files:** `frontend/src/components/profile/PublicProfileModal.js` (new) or `/users/[userId]/page.js`, linked from `/matches`, `/chat`, `/events/[eventId]/mixer`, `/events/[eventId]`.
   - **Expected Behavior:** Clicking a match/attendee/host opens their backend privacy-filtered profile view (`profileVisibility`, `showCity`, `showInterests`, block guards).
10. **Notify Admins When Organizers Submit Pending Events**
    - **Side:** Backend only.
    - **Files:** `backend/src/services/event.service.js` (`createEvent`, `updateEvent`).
    - **Expected Behavior:** Submitting a `'pending'` event calls `NotificationService.safeNotifyAdmins` linking to `/admin/events?status=pending`.

### P3 — UI Polish & Non-Critical Enhancements
11. **Admin Report Summary for `message` Reports & Organizer Roster Search**
    - **Side:** Both (optional backend `attendeesQuerySchema` search + `AdminService.listReports` message preview snippet; frontend `/organizer/events/[eventId]`, `/admin/reports`, `/dashboard` pagination).
12. **Global Links to `/safety`, Host `profilePicture`, Notification Icon Coverage & Optional Post-Meetup Feedback**
    - **Side:** Frontend (`/safety` link in `Footer.js`, `organizer.profilePicture` on `/events/[eventId]`, icon cases for all 16 `NOTIFICATION_TYPES`); **Both** if Post-Meetup Feedback (`post_meetup_feedback_*`) is later added to product scope.
