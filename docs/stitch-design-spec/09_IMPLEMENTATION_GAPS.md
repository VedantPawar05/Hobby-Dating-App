# 09 — Implementation Gaps, Discrepancies & Technical Debt

Verified comparison between backend capabilities, frontend UI, product specifications, and test/copy consistency. **Do not hide or assume missing items exist.**

---

## 1. Backend-Only Features (Implemented in `backend/`, Missing UI in `frontend/`)

| Feature | Exact Backend Support | Current Frontend Status | Impact for Stitch Spec |
|---|---|---|---|
| **Dummy Payments & Paid Booking Checkout** | `PaymentTransaction` model, `PaymentService`, `DummyPaymentProvider`, `POST /api/payments/bookings/:bookingId/initiate`, `POST /api/payments/:transactionId/process` (`success`/`failure`/`cancel`), `GET /api/payments/my-transactions`, `BookingService.createBookingCheckout` | **NOT INTEGRATED.** No `payment.service.js`, no checkout modal/drawer on `/events/[eventId]`, no payment history or refund indicator on `/dashboard`. `events/[eventId]/page.js` still calls `POST /api/bookings/:eventId` assuming immediate `confirmed`. | Include a simulated Dummy Payment Checkout step when booking `price > 0` events in Stitch designs, tagged clearly as a pending frontend integration. |
| **Forgot Password / Reset Password** | `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` (`auth.routes.js`, `auth.validator.js`, `email.service.js`) | **NOT BUILT.** `(auth)/forgot-password/page.js` and `(auth)/reset-password/page.js` do not exist; `/login` has no "Forgot password?" link. | Include UI flows mapped to these ready backend routes, noting missing Next.js pages. |
| **Email Verification Flow** | `POST /api/auth/verify-email`, `POST /api/auth/resend-verification`, `User.isEmailVerified` | **NOT BUILT.** `(auth)/verify-email/page.js` does not exist; no unverified banner in `/profile` or `/dashboard`. | Document verification banner + `/verify-email` route as backend-ready / frontend-missing. |
| **Public Member Profile View** | `GET /api/users/:userId/public` (`UserService.getPublicProfile` enforcing `public`/`members_only`/`matches_only`, `showCity`, `showInterests`, and blocks) | **NOT INTEGRATED.** `userService.getPublicProfile` helper exists in `user.service.js`, but `/users/[userId]/page.js` does not exist and neither `/matches`, `/chat`, nor `/events/[eventId]/mixer` links to a full profile modal/page. | Document optional Member Profile Sheet/Modal for `/matches`, `/chat`, and `/mixer`. |
| **Message-Level Reporting** | `createReportSchema` allows `targetType: 'message'` (`admin.constants.js`, `report.validator.js`) | **UI MISSING.** `/chat` message bubbles have no report trigger, and `ReportModal.js` only defines `PRESET_REASONS` for `event` and `user`. | Add per-message `Report` trigger in `/chat` design spec (noted as backend-ready, UI-missing). |
| **In-App Block User Trigger** | `POST /api/users/block` (`userService.blockUser`) | **TRIGGER MISSING.** Users can *view and unblock* at `/profile` (`BlockedUsersList.js`), but there is **no Block button** anywhere on `/events/[eventId]/mixer`, `/matches`, or `/chat`! | Add `Block User` action inside `/chat` header menu, `/matches` cards, and `/mixer` cards. |

---

## 2. Completely Missing Features (Neither Frontend Nor Backend)

| Feature | Verification Result | Notes |
|---|---|---|
| **Post-Event Feedback & Ratings (`4.12 Feedback`)** | **COMPLETELY MISSING.** No `feedback.model.js`, `feedback.routes.js`, `feedback.service.js`, or `/feedback` page exists in either `backend/` or `frontend/`. | Do not fabricate feedback endpoints; exclude from current-system features or mark explicitly as a planned future module. |
| **Static Safety Guidelines & Help/Support Pages** | **COMPLETELY MISSING.** `/safety` and `/support` Next.js pages do not exist; no support ticket model exists beyond moderation `Report`. | Safety is handled via `ReportModal` + `BlockedUsersList` + `AccountSafetyModal`. |

---

## 3. UI-to-Backend Bugs, Contract Mismatches & Legacy Copy

1. **Organizer `EventFormModal.js` Offers Forbidden `'published'` Option (`frontend/src/components/organizer/EventFormModal.js:288`):**
   - Modal `<select name="status">` lets organizers pick `Published`, whereas `createEventSchema`, `updateEventSchema`, and `Event` schema `pre('save')` hooks reject non-admin `published` transitions with `400`/`403`. Should only allow `Draft` or `Pending Review`.
2. **Event Details Displays `Cancel Booking` Even After Check-In (`frontend/src/app/(main)/events/[eventId]/page.js:338-346`):**
   - Unlike `/dashboard/page.js` (which hides `Cancel` when `b.checkedIn` is true), `/events/[eventId]/page.js` renders `Cancel Booking` for any confirmed booking; clicking it after check-in triggers a backend `400` error.
3. **Member Password Change Missing Outside Admin Console:**
   - `/admin/settings` renders a `Change Password` form calling `PATCH /api/auth/password`, whereas `/profile` (`AccountSafetyModal.js` tab) only offers `Deactivate` and `Permanent Delete` — regular members and organizers have no Change Password form in UI.
4. **Stale Informational Copy in Admin Organizers Page (`frontend/src/app/admin/organizers/page.js:85-87`):**
   - Banner states *"No self-service organizer application workflow exists in the current backend"*, which is outdated because `/become-organizer` and `/admin/applications` are fully implemented and live.
5. **No "Chat" Button Inside Mixer Event-Matches Panel (`frontend/src/app/(main)/events/[eventId]/mixer/page.js:301-340`):**
   - Mutual matches displayed inline at the bottom of the mixer page don't render a direct `Chat` button (users must click `View All Mutual Matches` -> `/matches` -> `Chat`).
6. **Legacy `"Ricoz"` Copy Leakages Across UI:**
   - Login button (`"Sign In to Ricoz"`), `/matches` fallback (`"Ricoz Member"`, `"shared Ricoz activity"`), `AdminSidebar` (`"Ricoz Moderation"`), `AdminRoute` (`"Ricoz Club administrators"`), `/become-organizer`, `backend/.env.example`, and `package.json`.
7. **Frontend Automated Tests Missing (`frontend/package.json`):**
   - Backend uses Vitest + Supertest (environment `npm` execution was blocked by unavailable default CWD `Ricoz` in this session, so live runtime test counts are **not re-verified in this session**), while `frontend/` has **zero** unit/integration/E2E tests configured.
8. **Socket.io Cross-Route Presence & Real-Time Notifications:**
   - `NotificationBell.js` polls `GET /api/notifications/unread-count` every `30000ms` rather than pushing new notifications over Socket.io; Socket rooms are only subscribed while `/chat` is mounted.
