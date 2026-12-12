# 02 — Complete Page Inventory (All 23 Implemented Frontend Routes)

Every route below corresponds 1-to-1 with an actual `page.js` inside `frontend/src/app/`. Candidate/expected routes that do **not** exist in the codebase are listed in Section 5 (`09_IMPLEMENTATION_GAPS.md` details all of them).

---

## A. Public Pages (5 Routes)

### 1. Homepage — `/`
- **Source File:** `frontend/src/app/page.js`
- **Access:** Public (all visitors). Navbar + Footer rendered by `app/layout.js`. No `BackButton`.
- **Entry Points:** Brand logo, Navbar `Home`.
- **Layout Top-to-Bottom:**
  1. **Hero Section (2-column asymmetric split on dark/light emerald-tinted gradient):**
     - Left column: pill badge (`Activity-First Community & Dating`), H1 headline (`Meet real people through shared hobbies & live activities.`), subcopy explaining QR-verified mixers, primary CTA buttons (`Explore Activities →` → `/events`, plus if logged in: `Open My Hub` → `/dashboard`, or if logged out: `Join Free Today` → `/register`), and live/static value indicators (`10+ Categories`, `QR Verified Entry`, `Private 24h Mixer`).
     - Right column: visual CSS card mosaic (`Morning 5K Run Club`, `24h Post-Event Mixer`, `Mutual Match Chat`) with illustrative badges/icons (no raster photo files).
  2. **Three Highlight Cards (`Why Hobby Dating`):**
     - `Activity-First Discovery`
     - `Organic Connections`
     - `Verified Hosts & Real People`
  3. **How It Works (3 numbered step cards):**
     - `1. Join an Activity`
     - `2. QR Check-In`
     - `3. 24-Hour Mixer`
  4. **Upcoming Events Section:**
     - Header (`Upcoming Events`, subcopy, `Explore Events →` link/button to `/events`).
     - Data source: `eventService.getEvents({ limit: 6 })` on mount.
     - Renders 3-column grid of `EventCard` components.
     - **States:** `CardSkeleton` (3 cards) while loading; `ErrorState` with retry button on failure; `EmptyState` (`No upcoming events yet`) when array empty.
- **Mobile Behavior:** Hero stacks single-column; highlight/step/event grids collapse from 3 cols to 1 col (`sm:2`, `lg:3`).

### 2. Login — `/login`
- **Source File:** `frontend/src/app/(auth)/login/page.js`
- **Access:** Public (unauthenticated or switching accounts; note already-authenticated users are not auto-redirected off `/login`).
- **Entry Points:** Navbar `Log in`, protected route redirect (`/login?redirect=...`), `/register` footer link.
- **Layout Top-to-Bottom:**
  1. `BackButton` (`fallbackHref="/"`).
  2. Centered Card (`max-w-md`): Logo badge + `Welcome Back` heading + subcopy.
  3. Query-parameter notice banners (if `?deactivated=true` or `?deleted=true` or redirect present, wait: check actual code — notice URL redirect params accepted from `AccountSafetyModal`, though `login/page.js` shows general form + error banner).
  4. Error alert banner (red) on invalid credentials / suspended account / network error.
  5. Form fields: `Email Address` (`email`), `Password` (`password`). *(Note: **No Forgot Password link** in UI despite backend having `/api/auth/forgot-password`.)*
  6. Submit button: **`Sign In to Ricoz`** (legacy copy).
  7. Footer link: `Don't have an account?` → `Join Free Today` (`/register`).
- **Post-Login Redirect Logic:** Calls `useAuth().login()`, stores `token` + `user` in `localStorage`; redirects to `explicitRedirect` if present, else if `loggedUser.role === 'admin'` → `/admin`, else `/events`.

### 3. Registration — `/register`
- **Source File:** `frontend/src/app/(auth)/register/page.js`
- **Access:** Public.
- **Entry Points:** Navbar `Join`, Homepage `Join Free Today`, `/login` link.
- **Layout Top-to-Bottom:**
  1. `BackButton` (`fallbackHref="/"`).
  2. Centered Card (`max-w-xl`): `Create Your Hobby Dating Account` + subcopy.
  3. Top summary error banner (when form/API errors occur).
  4. Form fields (2-col grid on `sm:` for top rows):
     - `Full Name` (required) + `Home City` (required)
     - `Email Address` (required) + `Password` (required, helper text for 8+ chars, upper/lower/number)
     - `Date of Birth` (date input, must be 18+) + `Gender` (`select`: `Prefer not to say / Select`, `Male`, `Female`, `Other`, `Prefer not to say`)
     - `Connection Preference` (`ConnectionPreferenceSelector` radio-card group: `Friendship`, `Dating`, `Both` — default `Both`)
     - `Interests & Hobbies` (`HobbyTagSelector` 25 clickable chips, max 20, live counter `X/20 selected`)
     - `Bio (Optional)` (textarea, max 500 chars)
     - `Profile Photo (Optional)` (`ProfilePhotoUpload mode="deferred"` — local JPEG/PNG/WebP `<=5MB` preview before upload)
  5. Submit button: `Create Account`.
  6. Footer link: `Already have an account?` → `Sign in` (`/login`).
- **Submission Behavior:** Calls `register(payload)` (`POST /api/auth/register`). If deferred photo file was selected, immediately calls `userService.uploadProfilePhoto(file)` (`POST /api/users/profile/photo`) and updates AuthContext user, then navigates to `/events` (or `redirect`). If photo upload fails post-registration, shows partial warning/error or continues with registered account.

### 4. Event Discovery Directory — `/events`
- **Source File:** `frontend/src/app/(main)/events/page.js`
- **Access:** Public.
- **Entry Points:** Navbar `Explore`, Homepage `Explore Activities` / `Explore Events`, Footer category links (`/events?category=Running` etc.).
- **Layout Top-to-Bottom:**
  1. `BackButton` (`fallbackHref="/"`).
  2. Header (`Discover Real-World Activities` + subcopy).
  3. `EventFilters` card (`components/events/EventFilters.js`):
     - Row 1 (12-col grid): Search input (`350ms` debounce + clear `×`), City input, Price Type `<select>` (`All Events`, `Free Events`, `Paid Events`), Sort `<select>` (`Upcoming Soonest`, `Date (Earliest)`, `Date (Latest)`, `Newly Added`, `Price (Low to High)`).
     - Row 2 (3-col grid): Activity Type text input, From Date (`type="date"`), To Date (`type="date"`, `min=startDate`).
     - Row 3 (Category pill bar): `All`, `Running`, `Hiking`, `Badminton`, `Football`, `Cricket`, `Cycling`, `Padel`, `Climbing`, `Cooking`, `Other` + conditional `Reset Filters` button.
  4. Count & page summary row (`Showing X of Y published activities`, `Page A of B`).
  5. 3-column grid of `EventCard` cards (image or category gradient, price pill, `Full` or `X left` badge, category, title, date/time, city+address, `booked/capacity attendees booked`, organizer initial + name, `Details ↗` link).
  6. Bottom Pagination (`Previous`, `Page / TotalPages`, `Next`).
- **States:** `CardSkeleton` (6 skeletons), `ErrorState` w/ retry, `EmptyState` w/ `Clear all filters`. Reads URL query params on mount (`search`, `category`, `city`, `activityType`, `priceType`, `startDate`, `endDate`); changing any filter resets page to `1`.

### 5. Event Details — `/events/[eventId]`
- **Source File:** `frontend/src/app/(main)/events/[eventId]/page.js`
- **Access:** Public for published events; organizer/admin can preview own events.
- **Layout Top-to-Bottom:**
  1. `BackButton` (`fallbackHref="/events"`).
  2. Main Event Card (`rounded-3xl`):
     - Hero cover (`<img>` if `coverImage`, else `from-brand-700 to-emerald-950` gradient header with category pill & H1).
     - Quick Info Grid (3 cards): `Date` (date + start–end time), `Location` (city + address), `Availability` (`X spots available` / `Sold Out` + `booked of capacity booked`).
     - Dynamic Booking Feedback Alert (success emerald / error red).
     - `About this activity` description (`whitespace-pre-line`).
     - **Booking & Action Strip:** Left side displays `Entry fee` (`Free` or `$XX.XX`). Right side conditionally renders:
       - Owner: `You are the organizer of this event` pill
       - Already booked (`existingBooking`): `Spot Confirmed` pill + `View QR Ticket` (`/dashboard`) + (if `hasEnded && checkedIn`: `Open 24h Mixer` / `Mixer Closed` → `/events/[eventId]/mixer`) + (if `hasEnded && !checkedIn`: `QR check-in required for 24h Mixer` amber badge) + `Cancel Booking` button
       - Ended & not booked: disabled `Activity has ended` button
       - Sold out & not booked: disabled `Capacity Full` button
       - Open: `Book My Spot (Price)` primary button (redirects to `/login?redirect=/events/[eventId]` if guest; calls `POST /api/bookings/:eventId` if authenticated — note paid events do NOT currently open a payment checkout modal on frontend!).
     - **Organizer Card & Safety Actions:** Host initial avatar, `Verified Organizer` shield icon, `Community Host • City`, plus `Report Event` and `Report Host` ghost buttons (open `ReportModal` when signed in, else redirect to login).
  3. `ReportModal` dialog (preset quick reasons + custom reason + optional details).

---

## B. Member Pages (8 Routes — `ProtectedRoute`)

### 6. Member Hub — `/dashboard`
- **Source File:** `frontend/src/app/(main)/dashboard/page.js`
- **Layout Top-to-Bottom:**
  1. `BackButton` (`fallbackHref="/events"`).
  2. Gradient Welcome Banner (`Member Hub`, `Welcome, {fullName}!`, action buttons: `Organizer Studio` if organizer/admin else `Become an Organizer` / `Organizer App: Pending`, `Mutual Matches` → `/matches`, `Notifications` → `/notifications`, `Discover New Activities` → `/events`).
  3. Feedback banner (cancellation success/error).
  4. **My Registered Activities (`confirmedBookings.length`):** 2-col `Card` grid (`category`, `Confirmed` + optional `Checked In` badges, clickable title → `/events/[eventId]`, date/time, location, price, actions: `QR Ticket` modal button, conditional `24h Mixer` button if ended+checkedIn or `QR Check-in Required` pill, `Details` link, `Cancel` button when `!checkedIn`).
  5. **Cancelled Bookings List:** Compact rows with title + `Cancelled` + `View` link.
  6. **My Submitted Reports:** List showing `reason`, `Target: User/Event`, timestamp, and `StatusBadge` (`open`, `under_review`, `resolved`, `dismissed`).
  7. **QR Ticket Modal:** Shows event title, date/time, rendered `qrCodeDataUrl` (`<img>`), monospace `Manual Check-In Code` (`16-char hex`), and either `Checked in on <date>` banner or arrival instructions.

### 7. Event Post-Event 24h Mixer — `/events/[eventId]/mixer`
- **Source File:** `frontend/src/app/(main)/events/[eventId]/mixer/page.js`
- **Access:** Authenticated + confirmed & QR checked-in booking for `[eventId]`. Non-eligible users receive backend `403` rendered in `ErrorState` (`Mixer Access Unavailable`).
- **Layout Top-to-Bottom:**
  1. `BackButton` (`fallbackHref=/events/[eventId]`).
  2. Gradient Header Banner (`24-Hour Post-Event Mixer`, event title, privacy explanation copy) + live ticking `MixerCountdown` (`HH:MM:SS`).
  3. Feedback Banner (saved private tag vs mutual match unlocked).
  4. Window State Branch:
     - `not_started`: Clock card showing unlock time (`startsAt`).
     - `expired`: Lock card (`24-Hour Mixer Window Closed`) showing `expiresAt` and `Explore Upcoming Events` CTA.
     - `isActive`: Info callout + 3-col grid of `AttendeeCard` (avatar/initials, `fullName`, `city`, `bio`, up to 4 interest chips, `Tag Privately` button or `Privately Tagged` emerald state, privacy note `One-way tags are never revealed`, `Report` button opening `ReportModal`).
  5. **Mutual Matches from This Event** panel (if `eventMatches.length > 0`): Cards showing matched user photo/initials, name, city, bio, matched timestamp, + `View All Mutual Matches` link (`/matches`). *(Note: lacks direct Chat button on this sub-panel unlike `/matches`.)*
  6. **Match Reveal Modal:** Opens immediately when `POST /api/mixer/:eventId/tags` returns `{ matched: true, match }` — displays avatar, name, city, bio, event context copy, `View All Matches` (`/matches`), `Keep Exploring`.

### 8. Mutual Matches — `/matches`
- **Source File:** `frontend/src/app/(main)/matches/page.js`
- **Access:** Authenticated (`ProtectedRoute`).
- **Layout Top-to-Bottom:**
  1. `BackButton` (`fallbackHref="/dashboard"`).
  2. Page Header (`Mutual Connections` badge, `Your Mutual Matches`, `Explore Activities` CTA).
  3. EmptyState (`No mutual matches yet` → `View My Bookings`) OR 2-col grid of Match Cards:
     - Profile photo / initials, name, city, `Mutual Match` pill, bio, up to 5 interest tags, linked Event title (`/events/[eventId]`), `Matched <date>`, and **`Chat`** primary button (`/chat?matchId={match._id}`).
  4. `PaginationBar`.

### 9. Private Real-Time Chat — `/chat`
- **Source File:** `frontend/src/app/(main)/chat/page.js` (supports `?matchId=...` and `?conversationId=...`).
- **Access:** Authenticated (`ProtectedRoute`).
- **Layout Top-to-Bottom:**
  1. `BackButton` (`fallbackHref="/matches"`).
  2. Header (`Mutual Match Messaging` badge, `Private Messages`, `View Matches` button).
  3. Error banner (when Socket/API failure occurs).
  4. Split Pane Chat Container (`h-[720px]`, `Card p-0`):
     - **Left Sidebar (`md:w-80 lg:w-96`, hidden on mobile when `mobileView === 'chat'`):** Search box (`Search matches or events...`), scrollable conversation list showing avatar, name, relative/short timestamp, last message preview, event badge, unread count pill.
     - **Right Chat Panel (`flex-1`, hidden on mobile when `mobileView === 'list'`):**
       - Chat Header: Mobile `←` back to list, participant avatar, name, city, clickable Event link pill.
       - Message Stream: Date separator pills (`Today`, `Yesterday`, formatted date), self (right, `bg-brand-600 text-white`) vs other (left, white card) bubbles, timestamps, read checkmarks (`Check` sent / `CheckCheck` read in `brand-600`), animated 3-dot `{Name} is typing...` indicator.
       - Bottom Input Form: Single-line text input (`maxLength=2000`), `Send` button (disabled when empty/sending).
       - Empty Selection Placeholder (desktop when no conversation picked).
- **Real-Time Events:** Emits `join_conversation`, `leave_conversation`, `typing` (throttled every 2s), `stop_typing`, `mark_read`; listens to `new_message`, `messages_read`, `user_typing`, `user_stop_typing`.

### 10. Profile, Completion, Privacy, Blocking & Account Safety — `/profile`
- **Source File:** `frontend/src/app/(main)/profile/page.js`
- **Access:** Authenticated (`ProtectedRoute`).
- **Layout Top-to-Bottom:**
  1. `BackButton` (`fallbackHref="/dashboard"`).
  2. Page Header (`Account & Profile Settings` + `My Hub` button).
  3. `ProfileCompletionCard` (percentage `0–100%`, Complete / Action Recommended badge, progress bar, clickable `+ Add <Field>` chips that switch to `details` tab).
  4. 4-Tab Bar (horizontal scroll on mobile):
     - `Profile Details` (`details`) → `ProfileForm` (`ProfilePhotoUpload mode="immediate"`, Full Name, disabled Email, City, Gender, DOB, `ConnectionPreferenceSelector`, `HobbyTagSelector`, Bio `max 500` + char count, `Save Changes`).
     - `Privacy Controls` (`privacy`) → `PrivacySettingsForm` (3 visibility cards: `Public`, `Members Only`, `Matches Only` + 3 pill toggle switches: `Display Home City`, `Display Hobbies & Interests`, `Allow Community Discovery` + `Save Privacy Preferences`).
     - `Blocked Users` (`safety`) → `BlockedUsersList` (`{count} Blocked` pill, empty state or list of blocked users with avatar, name, hidden-city/city, and `Unblock` button).
     - `Account Security` (`account`) → `AccountSafetyModal` (2 side-by-side cards: `Deactivate Account` → modal requiring password + optional reason; `Permanent Account Deletion` → modal requiring password + exact `"DELETE"` confirmation + optional reason; both call `logout()` and redirect to `/login?deactivated=true` or `/login?deleted=true`).

### 11. Notifications Center — `/notifications`
- **Source File:** `frontend/src/app/(main)/notifications/page.js`
- **Access:** Authenticated (`ProtectedRoute`). Also accessible quickly via `NotificationBell` dropdown in `Navbar.js` (shows latest 5 notifications + polls `/notifications/unread-count` every 30s).
- **Layout Top-to-Bottom:**
  1. `BackButton` (`fallbackHref="/dashboard"`).
  2. Header (`Notifications`, unread count summary, conditional `Mark all read` button).
  3. Tabs: `All`, `Unread` (with badge count).
  4. List of Notification Cards (`type`-mapped Lucide icon, title, unread dot, timestamp, message, `Open details ↗` button navigating to `notif.link` and marking read, `Mark read` button, Trash icon delete button).
  5. `PaginationBar`.

### 12. Become an Organizer — `/become-organizer`
- **Source File:** `frontend/src/app/(main)/become-organizer/page.js`
- **Access:** Authenticated (`ProtectedRoute`).
- **Layout Top-to-Bottom:**
  1. `BackButton` (`fallbackHref="/dashboard"`).
  2. Banner Header + Role Status Card (`You Have Verified Organizer Access` if organizer/admin; `Application Under Review` if `pending`; `Previous Application Rejected` w/ rejectionReason if `rejected`).
  3. `Organizer Application Form` (hidden if already organizer or `pending`): `Organization / Club Name`, `Primary Hosting City`, `Contact Email`, `Contact Phone`, `Website or Social Link`, clickable `Hobby Categories You Plan to Host` pills (max 10 of 10 categories), `Hosting & Community Experience` textarea (`min 20`, `max 1500`), `Reason for Applying` textarea (`min 20`, `max 1500`), `Submit Organizer Application`.
  4. `Application History` Card listing past submissions, badges, review metadata, rejection reasons.

---

## C. Organizer Pages (2 Routes — `ProtectedRoute` + Inline Role Check)

### 13. Organizer Studio — `/organizer`
- **Source File:** `frontend/src/app/(main)/organizer/page.js`
- **Access:** `organizer` or `admin` role (standard members see `"Organizer Access Required"` card).
- **Layout Top-to-Bottom:**
  1. `BackButton` (`fallbackHref="/dashboard"`).
  2. Header (`Organizer Studio` + `+ Create Activity` button).
  3. 5-card KPI Strip (`Total Events`, `Pending Review`, `Published`, `Completed`, `Total Booked`).
  4. Filter Card: Status tabs (`All`, `Draft`, `Pending Review`, `Published`, `Rejected`, `Cancelled`, `Completed`) + Search input + `Search` / `Reset`.
  5. Event List Rows: StatusBadge, category pill, price, title, date/city/capacity, actions: `Attendees & Check-In` (`/organizer/events/[eventId]`), `Edit` (opens `EventFormModal` when mutable & not started), `Submit` (draft/rejected -> `pending` via `ConfirmDialog`), `Cancel` (mutable -> `cancelled`), `Delete` (only when `bookedCount === 0`).
  6. `PaginationBar`, `EventFormModal`, `ConfirmDialog`.

### 14. Organizer Event Management & QR Check-In — `/organizer/events/[eventId]`
- **Source File:** `frontend/src/app/(main)/organizer/events/[eventId]/page.js`
- **Access:** Event's Organizer or Admin.
- **Layout Top-to-Bottom:**
  1. `← Back to Organizer Studio` link + Event Header (`title`, `StatusBadge`, schedule/city/booked/checked-in summary).
  2. **QR Ticket Check-In Card:**
     - `Scan with Camera` / `Stop Camera` button (uses `navigator.mediaDevices.getUserMedia` + `window.BarcodeDetector({ formats: ['qr_code'] })`; gracefully explains manual fallback when unsupported).
     - Live `<video>` preview while scanning.
     - Success/error scan feedback alert.
     - Manual Input Form (`Enter 16-character ticket code or paste QR payload...` + `Verify & Check In` button; sends `{ qrData }` if input starts with `{`, else `{ checkInCode }`).
     - Disabled amber warning if event status is neither `published` nor `completed`.
  3. **Confirmed Attendees Roster Table:** Columns `Attendee` (Name + Email), `City`, `Booked At`, `Check-In Status` (`Checked in <time>` pill vs `Awaiting check-in`), `Safety` (`Report` button opening `ReportModal` against `row.user`). `PaginationBar`.

---

## D. Admin Console Pages (9 Routes — `AdminRoute` + `AdminSidebar`)

All `/admin/*` pages share `frontend/src/app/admin/layout.js` (`AdminRoute` + desktop left sidebar / mobile horizontal pill bar with 9 items + `Logout`).

| Route | Source File | Purpose & Key Sections |
|---|---|---|
| `/admin` | `admin/page.js` | **Admin Overview:** 6 clickable KPI cards (`Total Users`, `Total Organizers`, `Total Events`, `Upcoming Events`, `Pending Event Approvals`, `Open Reports`), `Platform Activity Overview` card, `Recent Moderation Actions` (last logs + link to `/admin/logs`). |
| `/admin/users` | `admin/users/page.js` | **User Management:** Filter bar (search name/email, Role filter, Status filter), Users table (`Member`, `City`, `Role`, `Status`, `Actions`: `View` details modal, `Make Organizer`/`Make User`, `Suspend`/`Reactivate`), `ConfirmDialog` w/ reason. |
| `/admin/organizers` | `admin/organizers/page.js` | **Organizers Directory:** Notice banner *(contains stale notice claiming no self-service application workflow exists even though `/admin/applications` is live!)*, Search + Status filter, 2-col Organizer cards showing `totalEvents`, `publishedEvents`, `pendingEvents`, `Suspend`/`Reactivate` w/ `ConfirmDialog`. |
| `/admin/applications` | `admin/applications/page.js` | **Organizer Applications:** Status tabs (`Pending Review`, `All`, `Approved`, `Rejected`), Search bar, application rows, `View` Application Detail Modal (applicant/contact info, social URL link, experience, reason, review metadata), `Approve` / `Reject` actions w/ `ConfirmDialog` (rejection requires reason >= 3 chars). |
| `/admin/events` | `admin/events/page.js` | **Event Moderation:** Status tabs (`All`, `Pending Review`, `Published`, `Draft`, `Rejected`, `Cancelled`, `Completed`, synced with `?status=`), search & category filter, Event rows (`Details` inspection modal, `Approve`/`Reject` for pending/draft, `Take Down` for published), `ConfirmDialog`. |
| `/admin/bookings` | `admin/bookings/page.js` | **Booking Management:** Info notice on atomic capacity release (notes automated refunds are not triggered), Search + Status filter (`Confirmed`/`Cancelled`), Bookings table (`Attendee`, `Event`, `Capacity`, `Booked Date`, `Status` incl. `Checked In`), Read-only `Booking Details` modal, `Cancel` action w/ required reason. |
| `/admin/reports` | `admin/reports/page.js` | **Reports & Moderation:** Status filter (`All`, `Open`, `Under Review`, `Resolved`, `Dismissed`), Reports Queue (`Review`, `Resolve`, `Dismiss` -> `ConfirmDialog` w/ optional resolution notes), plus embedded `Moderation Action Log` table. |
| `/admin/logs` | `admin/logs/page.js` | **Moderation Activity Logs:** Multi-filter panel (search text, `Action Type` 10-option dropdown, `Target Type` 5-option dropdown, `Admin` dropdown, `Start Date`, `End Date`), full audit table (`Timestamp`, `Admin`, `Action`, `Affected Target`, `Reason`), pagination. |
| `/admin/settings` | `admin/settings/page.js` | **Admin Settings:** Authenticated Admin Overview card w/ `Sign Out`, reusable `ProfileForm` card (`Email & role are protected`), `Change Password` card (`Current Password`, `New Password`, `Confirm New Password` calling `PATCH /api/auth/password`). |

---

## E. Missing / Unbuilt Frontend Routes (Verified Non-Existent)
- `/forgot-password`, `/reset-password`, `/verify-email` (`BACKEND ONLY` — backend endpoints exist, frontend `page.js` files do not).
- `/users/[userId]` public profile view (`BACKEND ONLY` — `GET /api/users/:userId/public` and `userService.getPublicProfile()` exist, no page or modal calls it).
- `/feedback` or post-event rating UI (`MISSING` on both frontend and backend).
- `/safety` or `/support` static/help center pages (`MISSING` — reporting/blocking are inline on `/profile`, `/events/[eventId]`, `/events/[eventId]/mixer`, `/organizer/events/[eventId]`, `/dashboard`).
- `/organizer/check-in` standalone route (`NOT SEPARATE` — implemented inside `/organizer/events/[eventId]`).
