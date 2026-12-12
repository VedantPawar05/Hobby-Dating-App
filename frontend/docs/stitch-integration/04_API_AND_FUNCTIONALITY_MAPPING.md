# 04 — API, Socket.io & Business Logic Mapping (Stitch UI → Existing Services & Backend)

Maps every Stitch interactive form, action, and screen state onto verified `frontend/src/services/*.js` functions and `backend/src/routes/*.js` endpoints. **No endpoints are invented.**

---

## 1. Authentication, Password Recovery & Profile Completion

| Stitch Screen / Action | Existing Frontend Service (`src/services/`) | Backend Endpoint (`backend/src/routes/`) | Validation / Notes |
|---|---|---|---|
| `login_*`: `Sign In` | `authService.login(credentials)` + `AuthContext.login()` | `POST /api/auth/login` | Enforces `authIpRateLimiter` + `authAccountRateLimiter`. Stores `token` in `localStorage` + HTTP-only cookie. |
| `Navbar` / `AdminSidebar`: `Sign Out` | `authService.logout()` + `AuthContext.logout()` | `POST /api/auth/logout` | Clears cookie, disconnects Socket.io client (`disconnectSocket()`), clears `localStorage`. |
| `forgot_password_*`: `Send Reset Link` | **NOT IN `auth.service.js`** *(needs `api.post('/auth/forgot-password', { email })`)* | `POST /api/auth/forgot-password` (**READY**) | Validated by `forgotPasswordSchema`, rate-limited, dispatches email via `email.service.js`. |
| `reset_password_*`: `Update Password` | **NOT IN `auth.service.js`** *(needs `api.post('/auth/reset-password', { token, password })`)* | `POST /api/auth/reset-password` (**READY**) | Uses `strongPasswordSchema` (8–128, upper, lower, digit) & invalidates active JWTs (`passwordChangedAt`). |
| `registration_*`: `Create My Account` | `authService.register(payload)` | `POST /api/auth/register` | Zod `registerSchema`: 18+ DOB, `GENDERS`, `CONNECTION_PREFERENCES`, max 20 `SUPPORTED_INTERESTS`. |
| `registration_*` / `edit_profile_*`: `Upload Photo` | `userService.uploadProfilePhoto(file)` | `POST /api/users/profile/photo` | Multipart field `'photo'`, JPEG/PNG/WebP `<= 5MB` → Cloudinary. |
| `edit_profile_*`: `Remove` photo | `userService.updateProfile({ profilePicture: null })` | `PATCH /api/users/profile` | **Note:** No `DELETE /api/users/profile/photo` endpoint exists; clearing sets `profilePicture: null`. |
| `profile_*` / `my_hub_*`: Completion bar | `userService.getProfileCompletion()` | `GET /api/users/profile/completion` | Weighted 0–100% across 8 fields (`fullName`, `email`, `city`, `dateOfBirth`, `gender`, `bio`, `interests`, `profilePicture`). |

---

## 2. Events, Bookings, Check-In & Unsupported Fields

| Stitch Screen / Action | Existing Service | Backend Endpoint | Functional Alignment / Warning |
|---|---|---|---|
| `homepage_*`: Upcoming Events | `eventService.getEvents({ limit: 6 })` | `GET /api/events` | Published future/discoverable events only. |
| `explore_events_*`: Search & Filters | `eventService.getEvents(params)` | `GET /api/events` (`eventQuerySchema`) | Supports `search`, `category`, `city`, `activityType`, `startDate`, `endDate`, `priceType`, `sortBy`, `sortOrder`, `page`, `limit`. **Note:** Preserve `activityType` text input from existing `EventFilters.js`; restrict category pills strictly to the 10 backend `EVENT_CATEGORIES`. |
| `event_details_*`: `Book My Spot` | `eventService.bookEvent(eventId)` | `POST /api/bookings/:eventId` | **Warning:** Backend `BookingService` supports `pending_payment` + `/api/payments/*` for paid events, while current UI expects immediate `confirmed` status. Keep paid-checkout integration scoped explicitly if activating paid events. |
| `event_details_*` / `my_bookings_*`: `Cancel Booking` | `eventService.cancelBooking(bookingId)` | `DELETE /api/bookings/:bookingId` | Rejected by backend (`400`) after `checkedIn=true` or after event start. Hide `Cancel Booking` when `checkedIn=true` on `/events/[eventId]` too! |
| `my_hub_*` / `my_bookings_*`: `QR Ticket` | `eventService.getBookingTicket(bookingId)` | `GET /api/bookings/:bookingId/ticket` | Returns `{ booking, qrCodeDataUrl, checkInCode }` (16-char uppercase hex — Stitch shows mock `VM-9482-JK`, keep real `checkInCode`). |
| `organizer_dashboard_*` & `event_management_*` | `eventService.getOrganizerEvents(params)` | `GET /api/events/organizer/my-events` | Returns events, `pagination`, `stats`. |
| `create_event_*`: `Save as Draft` / `Submit for Approval` | `eventService.createEvent(payload)` | `POST /api/events` (`createEventSchema`) | **ENUM MISMATCH:** Stitch dropdown includes `Padel & Racket`, `Arts & Crafts`, `Board Games`, `Photography`, `Book Club`, `Wellness` — **NONE** of these pass backend `EVENT_CATEGORIES` (`Running`, `Hiking`, `Badminton`, `Football`, `Cricket`, `Cycling`, `Padel`, `Climbing`, `Cooking`, `Other`). Must bind Stitch `<select>` to existing `EVENT_CATEGORIES`! |
| `edit_event_*`: `Save Changes` / `Submit for Approval` / `Cancel` / `Delete` | `eventService.updateEvent` / `deleteEvent` | `PATCH /api/events/:id` / `DELETE /api/events/:id` | Delete permitted only when `bookedCount === 0`; non-admins cannot set `status: 'published'`. |
| `attendee_management_*` & `qr_check_in_*` | `eventService.getEventAttendees`, `eventService.checkInAttendee` | `GET /api/events/:id/attendees`, `POST /api/events/:id/check-in` | Accepts `{ qrData }` (JSON starting with `{`) or `{ checkInCode }`. Enforces single-use QR, wrong-event rejection, cancelled rejection, organizer/admin ownership. |

---

## 3. Mixer, Mutual Matching, Real-Time Chat & Notifications

| Stitch Screen / Action | Existing Service / Socket | Backend Endpoint / Event | Verification Notes |
|---|---|---|---|
| `post_event_mixer_*`: Gate & Attendee Grid | `mixerService.getMixerAvailability`, `mixerService.getMixerAttendees` | `GET /api/mixer/:eventId/availability`, `GET /api/mixer/:eventId` | Enforces QR check-in, 24h window (`startsAt`, `expiresAt`, `remainingMs`), `privacy.allowDiscovery`, and bilateral `Block` exclusion. |
| `post_event_mixer_*`: `Privately Tag` | `mixerService.tagAttendee(eventId, toUserId)` | `POST /api/mixer/:eventId/tags` | Rate-limited; returns `{ tag, matched, match }`. One-way tags never notify; reciprocal opens `Mutual Match Reveal` modal. |
| `matches_*`: List Matches & `Chat` CTA | `mixerService.getMyMatches(params)` | `GET /api/mixer/matches` | Canonical matches persist after 24h mixer expiration. `Chat` routes to `/chat?matchId={match._id}`. |
| `chat_desktop` / `chat_list_mobile` / `chat_conversation_mobile` | `chatService.*` + `socket.service.js` | `POST /api/conversations`, `GET /api/conversations`, `GET /api/conversations/:id/messages`, `POST /api/conversations/:id/messages`, `PATCH /api/conversations/:id/read` + Socket events (`join_conversation`, `leave_conversation`, `typing`, `stop_typing`, `mark_read`, `new_message`, `messages_read`, `user_typing`, `user_stop_typing`) | Preserve typing indicator, read double-check (`CheckCheck`), block enforcement (`403`), and `maxLength=2000`. Note Stitch `mixer_match_chat_edge_states_mobile` `Reconnect` button maps to `socket.connect()`. |
| `notifications_*`: List, Filter, `Mark read`, `Mark all as read` | `notificationService.*` | `GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/read-all`, `PATCH /api/notifications/:id/read`, `DELETE /api/notifications/:id` | Keep `All` / `Unread` filter tabs and Trash delete action in Stitch view; clicking `notif.link` routes directly. |

---

## 4. Safety, Privacy, Organizer Applications & Admin Console

| Stitch Screen / Action | Existing Service | Backend Endpoint | Verification / Unsupported Flags |
|---|---|---|---|
| `privacy_settings_*`: `Save Settings` | `userService.updateProfile({ privacy })` | `PATCH /api/users/profile` | Partial privacy updates (`profileVisibility`, `showCity`, `showInterests`, `allowDiscovery`). |
| `blocked_users_*`: List & `Unblock` | `userService.getBlockedUsers`, `userService.unblockUser` | `GET /api/users/blocked`, `DELETE /api/users/block/:id` | Note `POST /api/users/block` (`userService.blockUser`) is still missing a UI trigger button in Chat/Matches/Mixer! |
| `report_user_event_*`: `Submit Report` | `reportService.submitReport` | `POST /api/reports` | Supports `event`, `user`, `message` (UI presets only cover `event` and `user`). Keep as `ReportModal` or wire safely. |
| `organizer_application_*`: Submit / Reapply | `organizerApplicationService.submitApplication`, `getMyApplications` | `POST /api/organizer-applications`, `GET /api/organizer-applications/me` | Note Stitch hobby pills include `Board Games` — keep `CATEGORY_CHOICES` aligned with backend `EVENT_CATEGORIES` (`Running`..`Other`). |
| `admin_dashboard*` | `adminService.getDashboardStats` | `GET /api/admin/stats` | Same KPIs + `recentModerationLogs`. |
| `admin_user_management` | `adminService.getUsers`, `getUserDetails`, `suspendUser`, `reactivateUser`, `updateUserRole` | `GET /api/admin/users`, `GET /api/admin/users/:id`, `PATCH /api/admin/users/:id/suspend|reactivate|role` | Requires `reason` (`3–500` chars) on suspend. |
| `admin_organizer_management` | `adminService.getOrganizers`, `suspendUser`, `reactivateUser` | `GET /api/admin/organizers` | Keep event counts + `Suspend`/`Reactivate`; add shortcut link to `/admin/applications`. |
| `admin_organizer_applications` | `adminService.getOrganizerApplications`, `approveOrganizerApplication`, `rejectOrganizerApplication` | `GET /api/admin/organizer-applications`, `PATCH .../approve|reject` | Rejection requires `reason` (`3–500` chars). |
| `admin_event_moderation` | `adminService.getEvents`, `getEventDetails`, `approveEvent`, `rejectEvent`, `cancelEvent` | `GET /api/admin/events`, `GET /api/admin/events/:id`, `PATCH .../approve|reject|cancel` | Rejection & cancellation require `reason`. |
| `admin_booking_management` | `adminService.getBookings`, `getBookingDetails`, `cancelBooking` | `GET /api/admin/bookings`, `GET /api/admin/bookings/:id`, `PATCH /api/admin/bookings/:id/cancel` | Retain existing `Cancel` action missing from Stitch table! Ignore Stitch's `N/A (Pay at Venue)` mock label or map to real `paymentStatus`. |
| `admin_report_moderation` | `adminService.getReports`, `reviewReport` | `GET /api/admin/reports`, `PATCH /api/admin/reports/:id/review` | Transitions: `under_review`, `resolved`, `dismissed`. |
| `admin_audit_logs` | `adminService.getModerationLogs` | `GET /api/admin/moderation-logs` | Keep `targetType`, `actionType`, `adminId`, `startDate`, `endDate`, `search` filters. |
| `admin_settings` | `userService.getProfile`, `updateProfile`, `authService.changePassword` | `GET /api/users/profile`, `PATCH /api/users/profile`, `PATCH /api/auth/password` | **UNSUPPORTED IN STITCH:** `Two-Factor Authentication Required` & `Session Timeout` (`30m`/`60m`) have **zero** backend endpoints/logic — **do not include** in live build; preserve `Change Password`! |
| `post_meetup_feedback_*` | **NONE** (`feedback.service.js` does not exist) | **NONE** | Explicitly tagged `Pending Backend Integration` in Stitch. Do **not** implement until backend API exists. |
