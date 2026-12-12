# 02 — Complete Route Mapping (75 Stitch Screens → Existing & New Next.js App Router Routes)

Maps every folder in `frontend/src/stitch_vibemeet_design_system/stitch_vibemeet_design_system/` to the actual routes in `frontend/src/app/`.

---

## 1. Direct Page-to-Route Mapping (1-to-1 & Responsive Pairs)

| Existing Next.js Route (`frontend/src/app/...`) | Auth / Guard | Mapped Stitch Screens (Desktop & Mobile) | Integration Pattern Notes |
|---|---|---|---|
| `/` (`page.js`) | Public | `homepage_desktop`, `homepage_mobile` | Unified responsive RSC/Client page styled via responsive Tailwind classes (`md:` / `lg:`). |
| `/login` (`(auth)/login/page.js`) | Public | `login_desktop`, `login_mobile` | Replace `"Sign In to Ricoz"` with VibeMeet card; strip `Default / Error State / Loading` preview bar. Add link to `/forgot-password` if built. |
| `/register` (`(auth)/register/page.js`) | Public | `registration_desktop`, `registration_mobile`, *(+ `registration_edge_states_mobile` validation reference)* | Keep 2-step photo (`deferred`) flow, `useAuth().register`, and exact backend Zod rules. |
| `/events` (`(main)/events/page.js`) | Public | `explore_events_desktop`, `explore_events_mobile` | Keep all existing `EventFilters` controls (`activityType` input missing in Stitch must be retained!); strip preview state switcher; decide against mobile bottom tab bar or harmonize globally. |
| `/events/[eventId]` (`(main)/events/[eventId]/page.js`) | Public (Owner/Admin preview) | `event_details_desktop`, `event_details_mobile` | Render booking state conditionally from `existingBooking` / `isFull` / `isPast` / `hasEnded` (strip Stitch's top state toggle buttons); keep sticky mobile booking CTA bar. |
| `/events/[eventId]/mixer` (`(main)/events/[eventId]/mixer/page.js`) | `ProtectedRoute` (Checked-in) | `post_event_mixer_desktop`, `post_event_mixer_mobile`, `mutual_match_reveal_desktop`, `mutual_match_reveal_mobile` | Match Reveal is an inline **modal dialog** triggered when `POST /api/mixer/:id/tags` returns `{ matched: true }` — do not create a separate route for Match Reveal. |
| `/matches` (`(main)/matches/page.js`) | `ProtectedRoute` | `matches_desktop`, `matches_mobile` | Keep `PaginationBar`, match cards, and `/chat?matchId=...` link; remove `"Toggle Empty"` preview button. |
| `/chat` (`(main)/chat/page.js`) | `ProtectedRoute` | `chat_desktop`, `chat_list_mobile`, `chat_conversation_mobile` | Existing `/chat` already implements desktop split-pane AND mobile list/thread toggle (`mobileView: 'list' \| 'chat'`) on one URL! Apply Stitch styling cleanly to both views. |
| `/notifications` (`(main)/notifications/page.js`) | `ProtectedRoute` | `notifications_desktop`, `notifications_mobile` | Keep `All` / `Unread` filter tabs, `PaginationBar`, and Trash delete action alongside `Mark read` & `Mark all read`. |
| `/become-organizer` (`(main)/become-organizer/page.js`) | `ProtectedRoute` | `organizer_application_desktop`, `organizer_application_mobile` | State driven automatically by `latestApplication.status` (`pending`/`approved`/`rejected`) + `user.role`; keep `Application History` timeline below. |

---

## 2. Multi-Screen Stitch Merges → Consolidated Existing Next.js Routes

| Existing Next.js Route | Mapped Stitch Screens | Why Consolidated / Recommended Treatment |
|---|---|---|
| `/dashboard` (`(main)/dashboard/page.js`) | `my_hub_member_dashboard_desktop`, `my_hub_member_dashboard_mobile`, `my_bookings_desktop`, `my_bookings_mobile`, `qr_ticket_desktop`, `qr_ticket_mobile` | Currently `/dashboard` houses the Welcome Banner + Booked Activities + Cancelled Bookings + Reports + **QR Ticket Modal** (`GET /api/bookings/:id/ticket`). **Recommendation:** Keep QR Ticket as a modal inside `/dashboard`, and optionally expose `/bookings` (or filter tabs `Upcoming`, `Past`, `Cancelled` directly in `/dashboard`) to match Stitch's `My Bookings` tabs without breaking `/dashboard` links. |
| `/profile` (`(main)/profile/page.js`) | `profile_desktop`, `profile_mobile`, `edit_profile_desktop`, `edit_profile_mobile`, `privacy_settings_desktop`, `privacy_settings_mobile`, `blocked_users_desktop`, `blocked_users_mobile` | Stitch splits Profile into 4 separate URLs (`Profile`, `Edit Profile`, `Privacy Settings`, `Blocked Users`), whereas existing `/profile` renders `ProfileCompletionCard` + 4 tabs (`Profile Details`, `Privacy Controls`, `Blocked Users`, `Account Security`). **Recommendation:** Keep `/profile` with VibeMeet sub-nav tabs (adding `Overview` / `Details` / `Privacy` / `Blocked` / `Account Security`) so zero existing links break and Account Security is preserved! |
| `/organizer` (`(main)/organizer/page.js`) | `organizer_dashboard_desktop`, `organizer_dashboard_mobile`, `event_management_desktop`, `event_management_mobile`, `create_event_desktop`, `create_event_mobile`, `edit_event_desktop`, `edit_event_mobile` | Stitch treats Organizer Studio as 4 separate routes with a left sidebar (`Dashboard`, `Event Management`, `Create Event`, `Edit Event`). Currently `/organizer` renders KPI cards + filterable Event Management list + `EventFormModal`. **Recommendation:** Apply Stitch KPI/card/sidebar styling inside `/organizer` (either keep `EventFormModal` or add `/organizer/events/new` & `/organizer/events/[eventId]/edit` only if desired — modal/inline drawer avoids extra route boilerplate while preserving `ConfirmDialog`). |
| `/organizer/events/[eventId]` (`(main)/organizer/events/[eventId]/page.js`) | `attendee_management_desktop`, `attendee_management_mobile`, `qr_check_in_desktop`, `qr_check_in_mobile` | Existing page combines the **QR Check-In Scanner** (camera + 16-char manual code) at top and the **Confirmed Attendees Roster** below on one route `/organizer/events/[eventId]`. Map both Stitch pairs into a tabbed or stacked two-section layout on `/organizer/events/[eventId]`. |
| Inline Modal / Shared UI (`ReportModal.js`) | `report_user_event_desktop`, `report_user_event_mobile` | Existing app opens `ReportModal` inline from `/events/[eventId]`, `/events/[eventId]/mixer`, and `/organizer/events/[eventId]` (preserving exact event/user context without leaving the page). Apply Stitch's form card styling inside `ReportModal.js` (keeping it a modal, not a separate page). |

---

## 3. Admin Console Route Mapping (`AdminRoute` + `AdminSidebar`)

| Existing Admin Route (`frontend/src/app/admin/...`) | Mapped Stitch Screens | Integration Notes |
|---|---|---|
| `/admin` (`admin/page.js`) | `admin_dashboard`, `admin_dashboard_mobile` | Restyle `AdminSidebar` (with optional desktop collapse state), 6 KPI cards, and `Recent Admin Activity` feed. |
| `/admin/users` (`admin/users/page.js`) | `admin_user_management`, `admin_management_cards_mobile` (`Users` tab) | Keep `View` account details modal, `Make Organizer`/`Make User`, `Suspend`/`Reactivate` w/ `ConfirmDialog`. |
| `/admin/organizers` (`admin/organizers/page.js`) | `admin_organizer_management` | Merge Stitch's `Review Pending Applications` shortcut + clean table/cards while **preserving** existing `eventStats` (`total`, `published`, `pending`) & `Suspend`/`Reactivate` buttons (and removing the stale dependency warning!). |
| `/admin/applications` (`admin/applications/page.js`) | `admin_organizer_applications` | Apply Stitch card & `Approve` / `Reject` modal layout; preserve `View` application detail modal + search/status filters. |
| `/admin/events` (`admin/events/page.js`) | `admin_event_moderation`, `admin_management_cards_mobile` (`Events` tab) | Restyle status tabs, event cards, `Details` modal, and `Approve`/`Reject`/`Take Down` `ConfirmDialog`. |
| `/admin/bookings` (`admin/bookings/page.js`) | `admin_booking_management` | Restyle table & Booking Details view; **retain** existing `Cancel Booking` moderation button & capacity info banner missing in Stitch. |
| `/admin/reports` (`admin/reports/page.js`) | `admin_report_moderation`, `admin_management_cards_mobile` (`Reports` tab) | Restyle Reports Queue + `Review` / `Resolve` / `Dismiss` `ConfirmDialog`; keep embedded Moderation Audit Log section or link to `/admin/logs`. |
| `/admin/logs` (`admin/logs/page.js`) | `admin_audit_logs` | Apply Stitch table styling while retaining existing multi-filter bar (`targetType`, `adminId`, `startDate`, `endDate`) & `PaginationBar`. |
| `/admin/settings` (`admin/settings/page.js`) | `admin_settings` | Apply Stitch card styling to existing Admin Overview + `ProfileForm` + `Change Password`; **do NOT implement** Stitch's mock `Session Timeout` select or unbuilt 2FA toggle. |

---

## 4. New Stitch Screens Without Existing Next.js Routes (Decision Required Before Coding)

| Stitch Screens | Backend Status | Proposed Route / Recommendation |
|---|---|---|
| `forgot_password_desktop`, `forgot_password_mobile` | **READY** (`POST /api/auth/forgot-password`) | Create `(auth)/forgot-password/page.js` and add `authService.forgotPassword(email)` + link from `/login`. |
| `reset_password_desktop`, `reset_password_mobile` | **READY** (`POST /api/auth/reset-password`) | Create `(auth)/reset-password/page.js` reading `?token=...` and calling `authService.resetPassword(...)`. |
| `safety_guidelines_desktop`, `safety_guidelines_mobile` | N/A (Pure static content) | Optional public route `(main)/safety/page.js` linked from footer/login/register; remove `[Official Support Email Placeholder]` text before publishing! |
| `post_meetup_feedback_desktop`, `post_meetup_feedback_mobile` | **NOT BUILT** (Neither model nor API route exists) | **DEFER / DO NOT WIRE YET** (Stitch itself explicitly marks this `"Pending Backend Integration"`). Keep out of active navigation until a backend Feedback API is built. |

---

## 5. Pure Design-Reference Sheets (No Standalone Routes)
These 5 mobile HTML files are **design system state cheat-sheets**, not live pages:
- `events_booking_edge_states_mobile` → Loading, Empty, Error, Full, Ended, Pending/Confirmed/Failed booking card states
- `mixer_match_chat_edge_states_mobile` → Mixer 5 states, Match 3 states, Chat Empty / Socket Disconnected / Blocked states
- `notifications_feedback_edge_states_mobile` → Notification Unread/Read/Empty + Feedback 5 future states
- `qr_organizer_edge_states_mobile` → QR 4 states + Organizer Application 3 states + Event Moderation 3 states
- `registration_edge_states_mobile` → Field errors, 18+ restriction, Photo upload failure (`Retry Upload`, `Skip for Now`)
