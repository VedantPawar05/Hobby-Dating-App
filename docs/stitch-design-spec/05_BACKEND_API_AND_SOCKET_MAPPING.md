# 05 — Backend API & Socket.io Mapping

Complete inventory of all backend routes mounted under `/api` (plus `/health` and `/ready`) in `backend/src/routes/index.js` and Socket.io events in `backend/src/socket/index.js`, cross-referenced with frontend usage.

---

## 1. Authentication & Health Endpoints

| Method & Path | Auth / Role | Request / Purpose | Frontend Integration |
|---|---|---|---|
| `GET /health` | Public | Server liveness probe (DB-independent) | Monitoring / Render health check |
| `GET /ready` | Public | DB readiness probe (`200` or `503`) | Monitoring |
| `POST /api/auth/register` | Public + `authRateLimiter` | Register user, returns `{ user, token }` + sets HTTP-only cookie | `/register` (`auth.service.js`) |
| `POST /api/auth/login` | Public + IP & email rate limiters | Login user, returns `{ user, token }` + cookie | `/login` (`auth.service.js`) |
| `POST /api/auth/logout` | Public | Clears auth cookie (`token`) | `Navbar`, `AdminSidebar`, `AccountSafetyModal` |
| `GET /api/auth/me` | JWT | Fetch authenticated user's safe profile | `AuthContext.js` on load |
| `PATCH /api/auth/password` | JWT | Verify `currentPassword`, set `newPassword`, update `passwordChangedAt`, re-issue token | `/admin/settings` (`authService.changePassword`) |
| `POST /api/auth/forgot-password` | Public + rate limiter | Generate password reset token & send email | **BACKEND ONLY** (no UI) |
| `POST /api/auth/reset-password` | Public + rate limiter | Reset password using token & invalidate prior JWTs | **BACKEND ONLY** (no UI) |
| `POST /api/auth/verify-email` | Public + rate limiter | Verify email token | **BACKEND ONLY** (no UI) |
| `POST /api/auth/resend-verification` | Public/Auth | Re-send verification email | **BACKEND ONLY** (no UI) |

---

## 2. User Profile, Privacy, Blocking & Account Safety (`/api/users`)

| Method & Path | Auth / Role | Purpose | Frontend Integration |
|---|---|---|---|
| `GET /api/users/profile` | JWT | Fetch full private profile | `/profile`, `/admin/settings` (`userService.getProfile`) |
| `PATCH /api/users/profile` | JWT | Partial update of profile fields & nested `privacy` (also clears photo via `{ profilePicture: null }`) | `/profile`, `/admin/settings` (`ProfileForm`, `PrivacySettingsForm`, `ProfilePhotoUpload`) |
| `GET /api/users/profile/completion` | JWT | Weighted `percentage` (`0–100`), `isComplete`, `completedFields`, `missingFields` | `/profile` (`ProfileCompletionCard`) |
| `POST /api/users/profile/photo` | JWT + Multer (`photo`) | Upload JPEG/PNG/WebP `<= 5MB` to Cloudinary | `/register`, `/profile` (`ProfilePhotoUpload`) |
| `GET /api/users/blocked` | JWT | List users blocked by current user | `/profile` Safety tab (`BlockedUsersList`) |
| `POST /api/users/block` | JWT | Block `targetUserId` (blocks discovery/mixer/chat/matches) | **Service exists (`userService.blockUser`), NO UI trigger button** |
| `DELETE /api/users/block/:targetUserId` | JWT | Unblock user | `/profile` (`BlockedUsersList`) |
| `POST /api/users/deactivate` | JWT | Password check + deactivate account + clear cookie + disconnect sockets | `/profile` (`AccountSafetyModal`) |
| `POST /api/users/delete-account` | JWT | Password + `"DELETE"` check + anonymize + release future booking capacity | `/profile` (`AccountSafetyModal`) |
| `GET /api/users/:userId/public` | Optional JWT | Privacy-filtered public profile (`public` / `members_only` / `matches_only`, respects blocks) | **BACKEND ONLY** (`userService.getPublicProfile` unused on pages) |
| `PATCH /api/users/:userId/role` | JWT + Admin | Update user role (also exposed under `/api/admin/users/:id/role`) | Admin uses `/api/admin/users/:id/role` |

---

## 3. Events, Bookings & Dummy Payments

### Events (`/api/events`)
| Method & Path | Auth / Role | Purpose | Frontend Integration |
|---|---|---|---|
| `GET /api/events` | Public | Filterable, searchable, sorted, paginated **published** events | `/`, `/events` (`eventService.getEvents`) |
| `GET /api/events/organizer/my-events` | JWT + Organizer/Admin | List organizer's own events + status counts + pagination | `/organizer` |
| `GET /api/events/:eventId` | Public | Event details (non-published visible only to owner/admin) | `/events/[eventId]`, `/organizer/events/[eventId]` |
| `POST /api/events` | JWT + Organizer/Admin | Create event (`draft` or `pending` only — `published` blocked) | `/organizer` (`EventFormModal`) |
| `PATCH /api/events/:eventId` | JWT + Organizer/Admin | Update own event (or transition `draft`/`rejected`->`pending` or `cancelled`) | `/organizer` (`EventFormModal`, `Submit`, `Cancel`) |
| `DELETE /api/events/:eventId` | JWT + Organizer/Admin | Delete own event (only if `bookedCount === 0`) | `/organizer` (`Delete`) |
| `GET /api/events/:eventId/attendees` | JWT + Organizer/Admin | Paginated confirmed attendee roster & check-in state | `/organizer/events/[eventId]` |
| `POST /api/events/:eventId/check-in` | JWT + Organizer/Admin | Single-use QR/code verification -> marks `checkedIn=true` & notifies attendee | `/organizer/events/[eventId]` |

### Bookings (`/api/bookings`)
| Method & Path | Auth / Role | Purpose | Frontend Integration |
|---|---|---|---|
| `POST /api/bookings/:eventId` | JWT | Create booking (free -> `confirmed`; paid -> `pending_payment` checkout or check `createBooking`) | `/events/[eventId]` (`Book My Spot`) — **Gap: Frontend expects immediate `confirmed` booking** |
| `GET /api/bookings/my-bookings` | JWT | List authenticated user's bookings (filterable by `status`) | `/dashboard`, `/events/[eventId]` |
| `GET /api/bookings/:bookingId/ticket` | JWT | Fetch QR PNG Data URL (`qrCodeDataUrl`) + 16-char `checkInCode` | `/dashboard` (`QR Ticket` modal) |
| `DELETE /api/bookings/:bookingId` | JWT | Cancel booking before check-in & event start, decrement capacity, simulated refund if paid | `/events/[eventId]`, `/dashboard` |

### Dummy Payments (`/api/payments` — **BACKEND ONLY**)
| Method & Path | Auth / Role | Purpose | Frontend Integration |
|---|---|---|---|
| `POST /api/payments/bookings/:bookingId/initiate` | JWT | Initiate dummy payment transaction (`idempotencyKey` optional) | **NOT INTEGRATED** (no `payment.service.js`) |
| `POST /api/payments/:transactionId/process` | JWT | Simulate payment outcome (`success` \| `failure` \| `cancel`) | **NOT INTEGRATED** |
| `GET /api/payments/my-transactions` | JWT | List user's payment transactions | **NOT INTEGRATED** |
| `GET /api/payments/:transactionId` | JWT | Get payment transaction details | **NOT INTEGRATED** |

---

## 4. Mixer, Mutual Matching & Real-Time Chat

### Post-Event Mixer & Matches (`/api/mixer`)
| Method & Path | Auth / Role | Purpose | Frontend Integration |
|---|---|---|---|
| `GET /api/mixer/:eventId/availability` | JWT | Check attendee check-in eligibility & 24h window (`not_started`, `active`, `expired`) | `/events/[eventId]/mixer` |
| `GET /api/mixer/:eventId` | JWT | List verified checked-in attendees (`allowDiscovery=true`, non-blocked) with caller's `taggedByMe` flag | `/events/[eventId]/mixer` |
| `POST /api/mixer/:eventId/tags` | JWT + Rate Limit | Privately tag `toUserId`; creates canonical `Match` & notifies both if reciprocal | `/events/[eventId]/mixer` (`Tag Privately`) |
| `GET /api/mixer/matches` | JWT | Paginated mutual matches (filterable by `eventId`) | `/matches`, `/events/[eventId]/mixer` |
| `GET /api/mixer/matches/:matchId` | JWT | Single match details (participant-only) | `mixer.service.js` helper |

### Private Conversations & Messages (`/api/conversations`)
| Method & Path | Auth / Role | Purpose | Frontend Integration |
|---|---|---|---|
| `POST /api/conversations` | JWT | Get or create 1:1 conversation for `matchId` (rejects non-participants or blocked) | `/chat?matchId=...` |
| `GET /api/conversations` | JWT | List user conversations sorted by `lastMessageAt` w/ `unreadCount` | `/chat` left sidebar |
| `GET /api/conversations/:id` | JWT | Conversation detail for participant | `/chat` |
| `GET /api/conversations/:id/messages` | JWT | Paginated message stream | `/chat` |
| `POST /api/conversations/:id/messages` | JWT + Rate Limit (`60/min`) | Persist message, broadcast `new_message` via Socket.io, trigger `new_message` notification | `/chat` Send bar |
| `PATCH /api/conversations/:id/read` | JWT | Mark incoming unread messages read + broadcast `messages_read` | `/chat` |

### Socket.io Real-Time Protocol (`backend/src/socket/index.js`)
- **Handshake Auth:** `auth.token` (from `localStorage.getItem('token')`) or HTTP-only cookie; verifies JWT, active/non-deleted user, `passwordChangedAt`. Joins personal user room `user:{userId}`.
- **Client → Server Events:**
  - `join_conversation` (`{ conversationId }`): Verifies participant + block status, joins room `conversation:{id}`.
  - `leave_conversation` (`{ conversationId }`): Leaves room & clears typing state.
  - `send_message` (`{ conversationId, content }`): Saves message via `ChatService.sendMessage`, emits ack + broadcasts.
  - `typing` (`{ conversationId }`) & `stop_typing` (`{ conversationId }`): Verifies joined participant room membership before emitting `user_typing` / `user_stop_typing` to room.
  - `mark_read` (`{ conversationId }`): Marks messages read and notifies room.
- **Server → Client Events:**
  - `new_message` (sent to `conversation:{id}` and `user:{otherId}`), `messages_read`, `user_typing`, `user_stop_typing`, `session_revoked` / forced disconnect on password change/deactivation/deletion.

---

## 5. Notifications, Reports, Applications & Admin Console

| Module / Prefix | Key Endpoints | Frontend Integration |
|---|---|---|
| `/api/notifications` | `GET /`, `GET /unread-count`, `PATCH /read-all`, `PATCH /:notificationId/read`, `DELETE /:notificationId` | `NotificationBell.js`, `/notifications` |
| `/api/reports` | `POST /` (targets: `user`, `event`, `message`), `GET /my-reports` | `ReportModal.js` (`user` & `event` only), `/dashboard` (`My Submitted Reports`) |
| `/api/organizer-applications` | `POST /` (rate-limited), `GET /me` | `/become-organizer`, `/dashboard` banner |
| `/api/admin/*` | `GET /stats`, Users (`GET /users`, `GET /users/:id`, `PATCH /users/:id/suspend|reactivate|role`), Organizers (`GET /organizers`), Apps (`GET /organizer-applications`, `PATCH .../approve|reject`), Events (`GET /events`, `GET /events/:id`, `PATCH .../approve|reject|cancel`), Bookings (`GET /bookings`, `GET /bookings/:id`, `PATCH .../cancel`), Reports (`GET /reports`, `PATCH /reports/:id/review`), Logs (`GET /moderation-logs`) | `/admin`, `/admin/users`, `/admin/organizers`, `/admin/applications`, `/admin/events`, `/admin/bookings`, `/admin/reports`, `/admin/logs` |
