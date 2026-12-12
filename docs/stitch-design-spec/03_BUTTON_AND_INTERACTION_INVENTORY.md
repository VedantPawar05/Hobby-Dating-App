# 03 — Button, Link & Interaction Inventory

Exhaustive mapping of every clickable control across all layouts, components, and pages, specifying exact labels, destinations, API triggers, and state changes.

---

## 1. Global Header (`Navbar.js`) & Footer (`Footer.js`)

| Component | Element / Label | Visibility Condition | Click Action / Trigger |
|---|---|---|---|
| `Navbar` | Brand logo (`H` + `Hobby Dating` / `Activity-First Dating`) | Always | Navigates to `/` |
| `Navbar` | `Home` (`Home` icon) | Always | Navigates to `/` |
| `Navbar` | `Explore` (`Compass` icon) | Always | Navigates to `/events` |
| `Navbar` | `My Hub` (`LayoutDashboard`) | Authenticated | Navigates to `/dashboard` |
| `Navbar` | `Matches` (`HeartHandshake`) | Authenticated | Navigates to `/matches` |
| `Navbar` | `Messages` (`MessageSquare`) | Authenticated | Navigates to `/chat` |
| `Navbar` | `Organizer` (`CalendarDays`) | Role `organizer` or `admin` | Navigates to `/organizer` |
| `Navbar` | `Host Events` (`Sparkles`) | Authenticated & Role `user` | Navigates to `/become-organizer` |
| `Navbar` | `Admin` (`Shield`) | Role `admin` | Navigates to `/admin` |
| `Navbar` | `NotificationBell` (Bell + badge >0, capped `9+`) | Authenticated | Toggles dropdown, calls `GET /api/notifications?limit=5` on open; polls `GET /api/notifications/unread-count` every 30s |
| `NotificationBell` | `Mark all read` | `unreadCount > 0` | Calls `PATCH /api/notifications/read-all`, marks local items read, sets count `0` |
| `NotificationBell` | Notification item row | Always when list > 0 | If unread: `PATCH /api/notifications/:id/read`; closes dropdown; navigates to `notif.link` if present |
| `NotificationBell` | `View all notifications →` | Dropdown footer | Closes dropdown, navigates to `/notifications` |
| `Navbar` | Profile avatar circle / `Profile` | Authenticated | Navigates to `/profile` (in desktop icon + mobile drawer) |
| `Navbar` | `LogOut` button / `Sign out` | Authenticated | Calls `logout()` (`POST /api/auth/logout`, clears `token` & `user` in `localStorage`), routes to `/` |
| `Navbar` | `Log in` | Logged out | Navigates to `/login` |
| `Navbar` | `Join` | Logged out | Navigates to `/register` |
| `Navbar` | Mobile Hamburger (`Menu` / `X`) | Screen `< md` | Toggles full-width mobile nav drawer |
| `Footer` | Activity links (`Running`, `Hiking`, `Padel`, `Climbing`) | Always | Navigates to `/events?category=<Name>` |
| `Footer` | Account/Platform links | Always | Navigates to `/events`, `/register`, `/login` |
| `BackButton` | `← Back` (`ArrowLeft`) | All inner pages except `/` & `/admin/*` | Calls `router.back()` if `window.history.length > 1`, else `router.push(fallbackHref)` |

---

## 2. Public Page Interactions

| Page | Control Label | Condition / State | Triggered Action / API |
|---|---|---|---|
| `/` | `Explore Activities →` / `Explore Events →` | Always | Navigates to `/events` |
| `/` | `Open My Hub` | Authenticated | Navigates to `/dashboard` |
| `/` | `Join Free Today` | Logged out | Navigates to `/register` |
| `/` | `Try Again` (`ErrorState`) | Fetch failed | Re-calls `GET /api/events?limit=6` |
| `/` | `EventCard` image/title/`Details ↗` | Upcoming events > 0 | Navigates to `/events/{event._id}` |
| `/login` | `Sign In to Ricoz` | Form submit | `POST /api/auth/login`; on success saves JWT+user, navigates to `?redirect`, or `/admin` (admin), or `/events` |
| `/login` | `Join Free Today` | Footer link | Navigates to `/register` |
| `/register` | `ConnectionPreferenceSelector` cards (`Friendship`, `Dating`, `Both`) | Always | Single-select state update (`connectionPreference`) |
| `/register` | `HobbyTagSelector` chips (25 sports/hobbies) | Max 20 selected | Toggles chip inclusion; unselected pills disable when length hits `20` |
| `/register` | `ProfilePhotoUpload` (`Choose Photo` / `Change Photo` / `Remove`) | `mode="deferred"` | Validates JPEG/PNG/WebP `<=5MB`, generates local `FileReader` DataURL preview & stores `File` object |
| `/register` | `Create Account` | Form submit | Client validation → `POST /api/auth/register` → if file selected, `POST /api/users/profile/photo` → navigates to `?redirect` or `/events` |
| `/events` | Category pill buttons (`All`, `Running`, … `Other`) | Always | Sets `filters.category`, resets `page` to `1`, fetches `GET /api/events` |
| `/events` | Search clear (`×`) / `Reset Filters` / `Clear all filters` | When filter active | Clears search or all filters, resets `page` to `1` |
| `/events` | `Previous` / `Next` pagination | `totalPages > 1` | Updates `page`, scrolls smoothly to top |
| `/events/[eventId]` | `Book My Spot ({price})` | Open, upcoming, not full, not booked | If guest → `/login?redirect=/events/[eventId]`; if signed in → `POST /api/bookings/:eventId`, updates UI + reloads event |
| `/events/[eventId]` | `View QR Ticket` | Booked (`existingBooking`) | Navigates to `/dashboard` |
| `/events/[eventId]` | `Open 24h Mixer` / `Mixer Closed` | Booked & `checkedIn` & ended | Navigates to `/events/[eventId]/mixer` |
| `/events/[eventId]` | `Cancel Booking` | Booked | Calls `DELETE /api/bookings/:bookingId`, clears `existingBooking`, reloads event *(Note: UI displays button even if checkedIn; backend rejects with 400)* |
| `/events/[eventId]` | `Report Event` / `Report Host` | `!isOwner` | If guest → `/login`; else opens `ReportModal` (`targetType: 'event'` or `'user'`) |

---

## 3. Member Page Interactions

| Page | Control Label | Condition / State | Triggered Action / API |
|---|---|---|---|
| `/dashboard` | Banner buttons (`Organizer Studio`, `Become an Organizer`, `Mutual Matches`, `Notifications`, `Discover New Activities`) | Role-dependent | Navigates to `/organizer`, `/become-organizer`, `/matches`, `/notifications`, `/events` |
| `/dashboard` | `QR Ticket` | Confirmed booking card | Calls `GET /api/bookings/:bookingId/ticket`, opens QR Check-In Pass Modal |
| `/dashboard` | Modal close `×` | QR Ticket modal open | Closes modal |
| `/dashboard` | `24h Mixer` | Event ended & `checkedIn` | Navigates to `/events/[eventId]/mixer` |
| `/dashboard` | `Cancel` | Booking `!checkedIn` | Calls `DELETE /api/bookings/:bookingId`, refreshes hub data |
| `/events/[eventId]/mixer` | `Tag Privately` (`AttendeeCard`) | `!taggedByMe`, active window | Calls `POST /api/mixer/:eventId/tags`; sets `taggedByMe=true`; if `{ matched: true }`, opens Match Reveal Modal |
| `/events/[eventId]/mixer` | `Privately Tagged` | `taggedByMe === true` | Non-clickable status badge (prevents duplicate tag) |
| `/events/[eventId]/mixer` | `Report` (`AttendeeCard`) | Always | Opens `ReportModal` for `targetType: 'user'` |
| `/events/[eventId]/mixer` | `View All Mutual Matches` / `View All Matches` | Match panel / Match Reveal modal | Navigates to `/matches` |
| `/events/[eventId]/mixer` | `Keep Exploring` / `×` | Match Reveal Modal | Closes modal |
| `/matches` | Event title link | Match has `event._id` | Navigates to `/events/{match.event._id}` |
| `/matches` | `Chat` | Each match card | Navigates to `/chat?matchId={match._id}` |
| `/matches` | `Prev` / `Next` (`PaginationBar`) | `totalPages > 1` | Updates `page` (`GET /api/mixer/matches`) |
| `/chat` | Conversation list button row | Conversations > 0 | Sets `activeId`, `mobileView='chat'`, replaces URL `/chat?conversationId=...`, loads `GET /api/conversations/:id` + `messages`, emits `join_conversation` & `mark_read` |
| `/chat` | Mobile `←` back arrow (`Back to conversations`) | `< md` when `mobileView === 'chat'` | Sets `mobileView='list'` |
| `/chat` | Event link pill in chat header | `activeConversation.event?._id` | Navigates to `/events/{id}` |
| `/chat` | `Send` button / Enter key (without Shift) | Non-empty trimmed text | Emits `stop_typing`, calls `POST /api/conversations/:id/messages`, appends message & scrolls down |
| `/profile` | `+ Add <Field>` missing chips (`ProfileCompletionCard`) | `!isComplete` | Switches active tab to `details` |
| `/profile` | Tabs (`Profile Details`, `Privacy Controls`, `Blocked Users`, `Account Security`) | Always | Switches tab content; updates URL `?tab=...` *(check `profile/page.js` — let's keep strictly verified: switches `activeTab` state)* |
| `/profile` | `ProfilePhotoUpload` (`mode="immediate"`: `Upload` / `Change` / `Remove`) | Details tab | Upload calls `POST /api/users/profile/photo`; Remove calls `PATCH /api/users/profile` (`{ profilePicture: null }`) |
| `/profile` | `Save Changes` (`ProfileForm`) | Details tab submit | Validates client-side → calls `PATCH /api/users/profile`, refreshes completion + AuthContext |
| `/profile` | Visibility cards (`Public`, `Members Only`, `Matches Only`) & 3 toggle switches | Privacy tab | Toggles state → `Save Privacy Preferences` submits `PATCH /api/users/profile` |
| `/profile` | `Unblock` | Blocked Users tab, count > 0 | Calls `DELETE /api/users/block/:targetUserId`, removes row |
| `/profile` | `Deactivate My Account` → modal `Deactivate` | Account Security tab | Calls `POST /api/users/deactivate`, then `logout()`, redirects `/login?deactivated=true` |
| `/profile` | `Delete Account Permanently` → modal `Delete Permanently` | Account Security tab, confirmation === `'DELETE'` | Calls `POST /api/users/delete-account`, then `logout()`, redirects `/login?deleted=true` |
| `/notifications` | `All` / `Unread` tab buttons | Always | Switches `filterTab`, resets `page=1`, reloads `GET /api/notifications` |
| `/notifications` | `Mark all read` | `unreadCount > 0` | Calls `PATCH /api/notifications/read-all` |
| `/notifications` | `Open details ↗` | `notif.link` present | Marks read if unread (`PATCH /api/notifications/:id/read`), routes to `notif.link` |
| `/notifications` | `Mark read` | `!notif.isRead` | Calls `PATCH /api/notifications/:id/read` |
| `/notifications` | Trash icon button | Each card | Calls `DELETE /api/notifications/:id` |
| `/become-organizer` | Hobby category pills | Form visible | Toggles categories (`max 10`) |
| `/become-organizer` | `Submit Organizer Application` | Form visible | Calls `POST /api/organizer-applications`, reloads applications |

---

## 4. Organizer & Admin Interactions

| Page | Control Label | Condition / State | Triggered Action / API |
|---|---|---|---|
| `/organizer` | `+ Create Activity` | Authorized | Opens `EventFormModal` (`initialEvent=null`) |
| `/organizer` | Status filter tabs (`All`, `Draft`, `Pending Review`, `Published`, `Rejected`, `Cancelled`, `Completed`) | Always | Sets `filters.status`, `page=1` |
| `/organizer` | `Attendees & Check-In` | Each event row | Navigates to `/organizer/events/[eventId]` |
| `/organizer` | `Edit` | Mutable & not started | Opens `EventFormModal` pre-populated with event |
| `/organizer` | `Submit` | `draft`/`rejected` & not started | Opens `ConfirmDialog` → calls `PATCH /api/events/:id` `{ status: 'pending' }` |
| `/organizer` | `Cancel` | Mutable | Opens `ConfirmDialog` → calls `PATCH /api/events/:id` `{ status: 'cancelled' }` |
| `/organizer` | `Delete` | `bookedCount === 0` | Opens `ConfirmDialog` → calls `DELETE /api/events/:id` |
| `EventFormModal` | `Save Changes` / `Create Activity` | Form submit | Calls `POST /api/events` or `PATCH /api/events/:id` |
| `/organizer/events/[eventId]` | `Scan with Camera` / `Stop Camera` | `canCheckIn` (`published`/`completed`) | Opens rear camera stream + `BarcodeDetector` loop every 600ms; submits decoded QR |
| `/organizer/events/[eventId]` | `Verify & Check In` | `canCheckIn` & non-empty input | Calls `POST /api/events/:eventId/check-in` w/ `{ qrData }` or `{ checkInCode }`, reloads roster |
| `/organizer/events/[eventId]` | `Report` | Attendee row != self | Opens `ReportModal` (`targetType: 'user'`) |
| `/admin/users` | `View`, `Make Organizer`/`Make User`, `Suspend`/`Reactivate` | Non-admin rows `!== self` | `View` → `GET /api/admin/users/:id` modal; Role/Status → `ConfirmDialog` → `PATCH /api/admin/users/:id/role|suspend|reactivate` |
| `/admin/organizers` | `Suspend`, `Reactivate` | Each organizer card | `ConfirmDialog` → `PATCH /api/admin/users/:id/suspend|reactivate` |
| `/admin/applications` | `View`, `Approve`, `Reject` | `View` always; `Approve`/`Reject` on `pending` | `View` opens detail modal; `Approve`/`Reject` → `ConfirmDialog` (reason required for reject) → `PATCH /api/admin/organizer-applications/:id/approve|reject` |
| `/admin/events` | `Details`, `Approve`, `Reject`, `Take Down` | Pending/draft -> Approve/Reject; Published -> Take Down | `Details` → `GET /api/admin/events/:id`; Moderation → `ConfirmDialog` → `PATCH /api/admin/events/:id/approve|reject|cancel` |
| `/admin/bookings` | `View`, `Cancel` | `Cancel` on `confirmed` | `View` → `GET /api/admin/bookings/:id`; `Cancel` → `ConfirmDialog` (reason required) → `PATCH /api/admin/bookings/:id/cancel` |
| `/admin/reports` | `Review`, `Resolve`, `Dismiss` | `open` -> Review/Resolve/Dismiss; `under_review` -> Resolve/Dismiss | `ConfirmDialog` w/ optional notes → `PATCH /api/admin/reports/:id/review` |
| `/admin/logs` | Search + 5 filter controls (`Action Type`, `Target`, `Admin`, `Start Date`, `End Date`) + `Reset` | Always | Calls `GET /api/admin/moderation-logs` |
| `/admin/settings` | `Sign Out`, `Save Changes` (`ProfileForm`), `Update Password` | Always | Calls `logout()`, `PATCH /api/users/profile`, `PATCH /api/auth/password` |
| `ReportModal` | Quick reason chips + custom Reason input + Details + `Submit Report` | Open | Validates reason >= 3 chars → calls `POST /api/reports`, shows thank-you screen w/ `Done` |

---

## 5. Missing Frontend Safety Controls Observed
- **Block User UI Trigger:** While `/profile` lets users view & **unblock** users (`DELETE /api/users/block/:id`), there is currently **no "Block User" button** in `/events/[eventId]/mixer` (`AttendeeCard`), `/matches`, or `/chat` header/menu, even though `POST /api/users/block` and `userService.blockUser` exist!
- **Report Message UI Trigger:** Backend supports `targetType: 'message'` in `Report` (`report.validator.js`), but `/chat` has no per-message report button and `ReportModal.js` only defines `PRESET_REASONS` for `event` and `user`.
