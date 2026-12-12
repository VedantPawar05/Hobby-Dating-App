# 06 — User Flows, Business Rules & UI States

Complete behavioral flows traced from Next.js UI handlers through Express controllers, services, Mongoose hooks, and Socket.io rooms.

---

## 1. End-to-End Core User Journeys

### 1.1 Onboarding & Authentication Flow
1. Guest opens `/` or `/register` → clicks `Join Free Today` / `Join`.
2. Enters required profile (`fullName`, `city`, `email`, `password` [8+ w/ upper, lower, digit], `dateOfBirth` [>= 18y]), optional `gender` (`Male`, `Female`, `Other`, `Prefer not to say`), `connectionPreference` (`Friendship` | `Dating` | `Both`), clickable `interests` (max 20 of 25), `bio`, and optional local `photo` (`JPEG/PNG/WebP <= 5MB`, held in `deferred` state).
3. Submitting calls `POST /api/auth/register` → creates `User`, sends `account_welcome` in-app notification + verification email (backend), sets HTTP-only cookie + returns `{ user, token }` stored in `localStorage`.
4. If photo file was chosen, frontend calls `POST /api/users/profile/photo` (Multer -> Cloudinary -> `User.profilePicture`) before routing to `/events` (or `?redirect`).
5. **Protected Route Guard:** Any logged-out navigation to `/dashboard`, `/profile`, `/matches`, `/chat`, `/notifications`, `/become-organizer`, `/organizer*`, `/events/*/mixer`, or `/admin*` redirects to `/login?redirect=<encodedPathname>`.

### 1.2 Event Discovery → Booking → QR Check-In Flow
1. Visitor filters `/events` via `EventFilters` (debounced search `350ms`, city, free/paid, sort, activityType, date range, category pills). Filters reset page to `1` and invoke `GET /api/events` (returns only `status: 'published'`, non-cancelled future/discoverable events).
2. Clicks `EventCard` → navigates to `/events/[eventId]`.
3. Signed-in user clicks `Book My Spot`:
   - **Free events:** Backend (`POST /api/bookings/:eventId`) atomically checks duplicate booking and increments `Event.bookedCount` (`bookedCount < capacity`), generates unique 16-char hex `checkInCode`, sets `status: 'confirmed'`, triggers `booking_confirmed` notification.
   - **Paid events (Current Gap):** Backend `BookingService` supports `pending_payment` + `/api/payments/*` dummy gateway lifecycle (`initiate` -> `process`: `success`/`failure`/`cancel`), whereas frontend currently assumes immediate `confirmed` booking from `POST /api/bookings/:eventId`.
4. User opens `/dashboard` → clicks `QR Ticket` on a confirmed booking card → calls `GET /api/bookings/:bookingId/ticket` → displays `qrCodeDataUrl` (PNG Data URL) + `checkInCode` string.
5. **Check-In Verification (`/organizer/events/[eventId]`):**
   - Event Organizer (or Admin) opens event management screen when event is `published` or `completed`.
   - Scans attendee QR via rear camera (`BarcodeDetector`) or submits 16-char code / JSON QR payload manually.
   - Backend (`POST /api/events/:eventId/check-in`) verifies ownership, matching event, confirmed status, and unused check-in status (single-use; rejects wrong event, cancelled, or duplicate check-ins), sets `checkedIn: true` & `checkedInAt`, sends `check_in_verified` notification.

### 1.3 Post-Event 24-Hour Mixer → Mutual Match → Private Chat
1. **Eligibility Rules (Server-Enforced):**
   - Event must have ended (`endDateTime <= now`), and current time must fall within `[endDateTime, endDateTime + 24h]` for active tagging.
   - Caller must hold a `confirmed` and `checkedIn: true` booking for the event (`403` otherwise).
   - Visible attendees list (`GET /api/mixer/:eventId`) includes only other `checkedIn: true` confirmed attendees of the same event with `privacy.allowDiscovery !== false`, excluding self and any blocked relationships in either direction (`BlockService.getBlockedRelationshipUserIds`).
2. **One-Way Private Tagging & Mutual Match Reveal:**
   - User clicks `Tag Privately` (`POST /api/mixer/:eventId/tags` w/ `{ toUserId }`).
   - Backend validates not self-tagging, window active (`410 MIXER_EXPIRED` if expired), not blocked, not duplicate (`MixerTag` unique index `(event, fromUser, toUser)`).
   - **No notification or reveal occurs on a one-way tag.** Card flips locally to `Privately Tagged`.
   - If reciprocal `(event, toUser, fromUser)` `MixerTag` already exists: backend atomically upserts a canonical `Match` sorted `[userA, userB]` (`unique index { users: 1, event: 1 }`), generates `mutual_match` notifications to **both** participants, returns `{ matched: true, match }`, and UI opens the **It's a Mutual Match!** reveal modal.
3. **Matches & Real-Time Messaging:**
   - `/matches` lists canonical mutual matches persistently (survives mixer 24h expiration) with `Chat` button linking to `/chat?matchId={match._id}`.
   - Opening `/chat?matchId=...` calls `POST /api/conversations` (`Match` participant + non-blocked check -> one conversation per match).
   - Selecting a conversation loads `GET /api/conversations/:id/messages`, marks unread messages read via REST + `mark_read` socket event, and joins `conversation:{id}`.
   - Sending message via `POST /api/conversations/:id/messages` persists validated/sanitized text (`1–2000` chars), emits `new_message` via Socket.io to recipient & conversation room, updates sidebar `lastMessage`, and creates a `new_message` notification for recipient (never leaking private text unless designed; deduplicated).

### 1.4 Profile, Privacy, Blocking, Reporting & Account Safety
- **Profile Completion (`/profile`):** Weighted across 8 fields (`fullName` 10, `email` 10, `city` 15, `dateOfBirth` 10, `gender` 10, `bio` 15, `interests` 15, `profilePicture` 15 -> `100%`).
- **Privacy Enforcement:** Partial updates to `privacy` merge without overwriting sibling keys (`profileVisibility`: `public` / `members_only` / `matches_only`, `showCity`, `showInterests`, `allowDiscovery`). Enforced in `UserService.getPublicProfile` and `MixerService.getMixerAttendees`.
- **Blocking:** Mutual access barrier across `/mixer`, `ChatService`, `Socket`, and `getPublicProfile`; **preserves existing Conversation history** while blocking new messages & room joins; `/profile` Blocked Users tab lists blocked accounts with `Unblock`.
- **Reporting (`ReportModal`):** Users report `event` or `user` (`message` also supported in backend). Reporter identity is never revealed to target; admins receive `admin_new_report` notifications and review in `/admin/reports`.
- **Deactivation vs Permanent Deletion:**
  - *Deactivation:* Password verified -> `isActive=false`, `tokenVersion`/session invalidated, cookie cleared, sockets disconnected.
  - *Permanent Deletion:* Password + `"DELETE"` verified -> sets `deletedAt`, anonymizes email/identity, atomically cancels confirmed future bookings and decrements `Event.bookedCount` capacity slots, creates audit record, clears cookie, disconnects sockets. Prevents repeat deletion.

### 1.5 Organizer Lifecycle & Admin Moderation
1. Member applies at `/become-organizer` (`POST /api/organizer-applications`) → Admin receives `admin_new_application` notification.
2. Admin reviews at `/admin/applications` → `Approve` atomically updates `user.role = 'organizer'`, sets `application.status = 'approved'`, logs `ModerationLog`, notifies applicant (`organizer_application_approved`); `Reject` stores required `rejectionReason` & notifies (`organizer_application_rejected`).
3. Organizer creates event at `/organizer` → forced to `draft` or `pending` (`Event` schema pre-save hook blocks non-admin `published`).
4. Admin approves/rejects/takes down events at `/admin/events`, suspends/reactivates/updates roles at `/admin/users` & `/admin/organizers`, cancels bookings with atomic capacity release at `/admin/bookings`, triages reports at `/admin/reports`, and audits history at `/admin/logs`.

---

## 2. All 16 Backend Notification Types & Links

Defined in `backend/src/constants/notification.constants.js` and rendered by `NotificationBell.js` & `/notifications`:
`account_welcome`, `organizer_application_submitted`, `organizer_application_approved`, `organizer_application_rejected`, `booking_confirmed`, `booking_cancelled`, `check_in_verified`, `mixer_active`, `event_approved`, `event_rejected`, `event_cancelled`, `event_updated`, `mutual_match`, `new_message`, `admin_new_application`, `admin_new_report`.
- Failure isolation: `NotificationService.safeCreate` catches DB errors and uses `{ recipient, dedupeKey }` unique sparse index so notification failures or retries never break primary bookings, matches, chat, or moderation.

---

## 3. Standardized UI State Matrix (Per Component)

| State | Component / Pattern Used Across Pages |
|---|---|
| **Loading** | `LoadingState` (spinning `Loader2` `text-brand-600` + message) on detail/hub/admin/chat; `CardSkeleton` (animated pulse cards: 3 on `/`, 6 on `/events`). Inline button spinners (`loading={bool}`) during form/action submits. |
| **Empty** | `EmptyState` (`rounded-2xl bg-surface-100` icon box, title, description, optional CTA button) for zero events, zero bookings, zero matches, zero conversations, zero notifications, zero mixer attendees, zero blocked users, zero admin rows. |
| **Error** | `ErrorState` (red circle `AlertCircle`, title, message, `Try Again` w/ `RefreshCw`) for page-load failures; inline red alert banner (`bg-red-50 border-red-200 text-red-800`) for action/form failures; field-level red text below inputs. |
| **Success** | Inline emerald banner (`bg-emerald-50 border-emerald-200 text-emerald-800`) for booking, cancellation, profile save, privacy save, organizer submission, and admin moderation actions; Match Reveal Modal for reciprocal mixer tag. |
| **Access Denied / Expired** | Auth redirect (`/login?redirect=...`); `AdminRoute` (`Admin Access Restricted`); Organizer role card (`Organizer Access Required`); Mixer `not_started` (`Clock` card) & `expired` (`Lock` card). |
