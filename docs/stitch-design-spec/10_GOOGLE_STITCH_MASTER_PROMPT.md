# 10 — Google Stitch Master Prompt (VIBEMEET Web & Mobile Responsive UI)

Copy and paste **Section 1 (Master Context)** together with any screen group in **Section 2** into **Google Stitch** to generate the complete, faithful, connected **VIBEMEET** UI backed by the exact routes, fields, states, and role permissions of this codebase.

---

## Section 1 — Master Architecture & Design System Prompt (Always Include)

```text
Design a complete, production-ready, responsive web application (Desktop 1440px + Mobile 390px) for **VIBEMEET** — an activity-first social discovery and dating platform.

CORE PRODUCT LOOP:
Discover Real-World Activities -> Book Spot (with QR Check-In Pass) -> Organizer Verifies Attendance via QR/Code -> Unlock 24-Hour Post-Event Mixer -> Privately Tag Verified Attendees (1-way tags stay secret) -> Mutual Tag Creates Canonical Match -> Real-Time Private Chat.

VISUAL DESIGN SYSTEM (VIBEMEET):
- Theme: Crisp airy light mode on `#f8fafc` (slate-50 canvas) with pure `#ffffff` elevated cards (`1px solid #e2e8f0`, rounded-xl/2xl, subtle shadows).
- Brand Primary: Deep Emerald `#059669` (CTAs, active tabs, selected hobby chips, self chat bubbles), Hover `#047857`, Dark Banner Gradient `linear-gradient(to right, #047857, #115e59)`, Soft Tint `#ecfdf5` (`brand-50`).
- Semantic Accents:
  - Success / Confirmed / Mutual Match: Emerald (`#ecfdf5` bg, `#047857` text, `#a7f3d0` border)
  - Scarcity / Pending Review / 24h Mixer Timer: Amber (`#fffbeb` bg, `#92400e` text)
  - Safety / Reports / Errors / Unread Badge: Rose/Red (`#f43f5e` / `#dc2626`)
- Typography: Clean geometric sans-serif (`Inter` / system-ui), bold/extrabold tight headings (`tracking-tight`), uppercase `11px–12px` form section labels, `font-mono` for QR check-in codes and countdown clocks.
- Icons: Crisp 1.5px/2px stroke icons (Lucide style).
- Logo: Rounded emerald `#059669` square badge with geometric V-pin mark + bold wordmark `VIBEMEET` and subtitle `Show Up. Connect Real.`

GLOBAL NAVIGATION SHELL (`Navbar` sticky top `64px` + `Footer` 4-column):
- Logged-out links: Home (`/`), Explore (`/events`), Log in (`/login`), Join (`/register`).
- Logged-in Member links: Home, Explore, My Hub (`/dashboard`), Matches (`/matches`), Messages (`/chat`), Host Events (`/become-organizer`), Notification Bell (with unread rose count badge + 5-item dropdown & Mark All Read), Profile Avatar circle (`/profile`), Sign out icon.
- Organizer links: replaces `Host Events` with `Organizer` (`/organizer`).
- Admin links: shows both `Organizer` (`/organizer`) and `Admin` (`/admin`).
- All inner non-home, non-admin pages begin with a subtle `← Back` action button.
- Every data screen must depict clear Loading, Empty, Error, and Success UI patterns where applicable.

STRICT REALITY CONSTRAINTS:
- Categories are strictly: Running, Hiking, Badminton, Football, Cricket, Cycling, Padel, Climbing, Cooking, Other.
- Connection Preferences are strictly single-select: Friendship, Dating, Both.
- Genders are strictly: Male, Female, Other, Prefer not to say.
- Privacy Visibility modes are strictly: Public, Members Only, Matches Only, plus toggles for Display Home City, Display Hobbies & Interests, and Allow Community Discovery.
- Do NOT invent unbuilt features (no video calls, no story feeds, no swipe decks, no public follower counts, no fake AI matchmakers).
```

---

## Section 2 — Modular Screen-Group Prompts for Google Stitch

### Prompt Group A: Public & Onboarding Screens (`/`, `/login`, `/register`, `/events`, `/events/[eventId]`)
```text
Using the VIBEMEET Design System above, generate high-fidelity Desktop & Mobile screens for the Public & Discovery experience:

1. HOMEPAGE (`/`):
- Asymmetric 2-column Hero: pill badge "Activity-First Community & Dating", headline "Meet real people through shared hobbies & live activities.", subcopy explaining QR-verified mixers, primary CTA "Explore Activities →" + secondary "Join Free Today" (or "Open My Hub"), value chips ("10+ Categories", "QR Verified Entry", "Private 24h Mixer"). Right side features an editorial card collage previewing "Morning 5K Run Club", "24h Post-Event Mixer", and "Mutual Match Unlocked".
- Section 2 ("Why VIBEMEET"): 3 icon cards — Activity-First Discovery, Organic Connections, Verified Hosts & Real People.
- Section 3 ("How It Works"): 3 numbered steps — 1. Join an Activity, 2. QR Check-In, 3. 24-Hour Mixer.
- Section 4 ("Upcoming Events"): 3-column grid of EventCards (cover image or category gradient header, Free/$ price pill, "X left" / "Full" pill, category label, title, date/time, city+venue, "booked / capacity booked", organizer avatar+name, "Details ↗") + "Explore Events →" CTA.

2. LOGIN (`/login`):
- `← Back`, centered card (`max-w-md`), VIBEMEET logo, "Welcome Back", Email + Password inputs, inline red error banner, primary submit "Sign In to VIBEMEET", footer link "Join Free Today". (Include subtle secondary note/link layout for Forgot Password labeled as coming-soon / backend-ready.)

3. REGISTRATION (`/register`):
- `← Back`, centered card (`max-w-xl`), "Create Your VIBEMEET Account".
- Two-column inputs: Full Name + Home City, Email + Password (w/ 8+ char uppercase/lowercase/digit helper).
- Date of Birth (18+ validation) + Gender dropdown (`Male`, `Female`, `Other`, `Prefer not to say`).
- Connection Preference radio cards (`Friendship`, `Dating`, `Both`).
- Clickable Interest Chips grid (`25` hobbies, `X/20 selected` live badge).
- Bio textarea (`max 500`), Profile Photo upload dropzone (`JPEG/PNG/WebP up to 5 MB`, preview + Change/Remove), and "Create Account" CTA.

4. EVENT DISCOVERY (`/events`):
- Filter Card: Search input w/ clear button, City input, Price Type select (`All Events`, `Free Events`, `Paid Events`), Sort select (`Upcoming Soonest`, `Date Earliest`, `Date Latest`, `Newly Added`, `Price Low-High`), second row (`Activity Type`, `From Date`, `To Date`), clickable Category pill bar (`All` + 10 categories) + `Reset Filters`.
- Results bar (`Showing X of Y published activities`), 3-column `EventCard` grid, and `Previous / Next` pagination.

5. EVENT DETAILS (`/events/[eventId]`):
- Large cover banner/photo, category pill + H1 title, 3-tile Quick Info grid (Date & Time, Location, Availability), About description, bottom Booking Action Strip showing `Entry fee` (`Free` or `$XX.XX`) alongside `Book My Spot` CTA — plus alternate state preview showing "Spot Confirmed", "View QR Ticket", "Open 24h Mixer", and "Cancel Booking", and Organizer card with Verified Host badge + `Report Event` & `Report Host` actions.
```

---

### Prompt Group B: Member Core Journey (`/dashboard`, `/events/[eventId]/mixer`, `/matches`, `/chat`)
```text
Using the VIBEMEET Design System above, generate high-fidelity Desktop & Mobile screens for the Member Activity-to-Match Journey:

1. MEMBER HUB (`/dashboard`):
- Emerald-to-teal gradient Welcome Banner (`Member Hub`, `Welcome, {Name}!`) with quick-action pills: `Become an Organizer` (or `Organizer Studio`), `Mutual Matches`, `Notifications`, `Discover New Activities`.
- Section "My Registered Activities": 2-column Booking Cards showing category, `Confirmed` + `Checked In` badges, title, date/time, venue, price, and action buttons (`QR Ticket`, `24h Mixer` or `QR Check-in Required`, `Details`, `Cancel`).
- Overlaid **QR Check-In Pass Modal**: event title, timestamp, crisp scannable QR code square, monospace 16-char `Manual Check-In Code`, and arrival instructions.
- Compact sections below for `Cancelled Bookings` and `My Submitted Reports` (with status pills `open`, `under_review`, `resolved`, `dismissed`).

2. 24-HOUR POST-EVENT MIXER (`/events/[eventId]/mixer`):
- Gradient header banner with "24-Hour Post-Event Mixer" pill, event name, privacy guarantee text, and live frosted-glass `MixerCountdown` timer (`Window Closes In HH:MM:SS`).
- Info notice: "Only confirmed attendees who completed QR check-in for this event appear here."
- 3-column `AttendeeCard` grid: circular avatar/initials, full name, city, bio, up to 4 interest pills, primary `Tag Privately` button OR emerald `Privately Tagged ✓` state, subtle footer "One-way tags are never revealed" + `Report` icon action.
- Overlaid **Match Reveal Modal**: emerald-teal header "It's a Mutual Match!", large circular avatar, matched name, city, bio, context pill "You and {Name} both privately tagged each other after {Event}", buttons `View All Matches` and `Keep Exploring`.

3. MUTUAL MATCHES (`/matches`):
- Header "Your Mutual Matches" + `Explore Activities` CTA.
- 2-column grid of Match Cards: avatar, name, city, emerald `Mutual Match` badge, bio, interest tags, clickable matched event link, `Matched <date>`, and prominent `Chat` button linking into `/chat`.

4. PRIVATE REAL-TIME CHAT (`/chat`):
- Split-pane container (`720px` height):
  - Left conversation sidebar (`360px`): search box ("Search matches or events..."), scrollable match threads with avatar, name, timestamp, message snippet, shared event badge, and unread count circle. Selected row highlighted with `border-l-4 border-brand-600` & `brand-50` tint.
  - Right active chat stream: header showing participant avatar, name, city, and clickable Event pill (plus mobile `← Back to conversations`); scrollable message bubbles with date separator pills (`TODAY`), sender bubbles in `#059669` white text on right with single/double read checkmarks, recipient bubbles in white bordered cards on left, live animated typing indicator (`{Name} is typing...`), and bottom input bar (`max 2000 chars`) + `Send` button.
```

---

### Prompt Group C: Account, Safety, Notifications & Organizer Hosting (`/profile`, `/notifications`, `/become-organizer`, `/organizer`, `/organizer/events/[eventId]`)
```text
Using the VIBEMEET Design System above, generate Desktop & Mobile screens for Member Profile/Safety, Notifications, and Organizer Tools:

1. PROFILE & SAFETY SETTINGS (`/profile`):
- Top `ProfileCompletionCard` showing `Profile Strength: 85%`, `Action Recommended` amber pill, animated progress bar, and clickable missing-field chips (`+ Add Bio / About You`, `+ Add Profile Picture`).
- 4-Tab Bar (`Profile Details`, `Privacy Controls`, `Blocked Users`, `Account Security`):
  - Tab 1 (`Profile Details`): Immediate Cloudinary Photo Upload preview + Change/Remove buttons, Full Name, read-only disabled Email, City, Gender select, DOB, Connection Preference cards, 25-chip HobbyTagSelector (`X/20`), Bio (`max 500`), `Save Changes`.
  - Tab 2 (`Privacy Controls`): 3 selectable visibility cards (`Public`, `Members Only`, `Matches Only`) + 3 animated toggle rows (`Display Home City`, `Display Hobbies & Interests`, `Allow Community Discovery`) + `Save Privacy Preferences`.
  - Tab 3 (`Blocked Users`): `{N} Blocked` badge, blocked member list with `Unblock` buttons (plus empty shield state).
  - Tab 4 (`Account Security`): 2 side-by-side cards (`Deactivate Account` amber card + `Permanent Account Deletion` rose/red card requiring password + typing `DELETE` in confirmation modal).

2. NOTIFICATIONS CENTER (`/notifications`) + NAVBAR BELL DROPDOWN:
- Header "Notifications" + `Mark all read` action. Tabs: `All` and `Unread (N)`.
- Cards with type-specific icon well (mutual match heart, booking calendar, application award, moderation shield, announcement sparkles), title, unread emerald dot, timestamp, message, `Open details ↗`, `Mark read`, and Trash delete button.

3. BECOME AN ORGANIZER (`/become-organizer`):
- Status banner card (`Pending Review` / `Rejected` w/ reason / `Verified Organizer`), application form (`Organization/Club Name`, `Primary Hosting City`, `Contact Email`, `Contact Phone`, `Website/Social`, max-10 clickable Hobby Category pills, `Hosting Experience` min 20 chars, `Reason for Applying` min 20 chars, `Submit Organizer Application`), and `Application History` timeline card below.

4. ORGANIZER STUDIO (`/organizer`) & EVENT CHECK-IN (`/organizer/events/[eventId]`):
- Studio: Header + `+ Create Activity` CTA (opens `EventFormModal` supporting `draft` or `pending` submission), 5-card KPI strip (`Total Events`, `Pending Review`, `Published`, `Completed`, `Total Booked`), status filter tabs, search bar, and event management rows (`Attendees & Check-In`, `Edit`, `Submit`, `Cancel`, `Delete`).
- Event Check-In Page: Event header summary, **QR Ticket Check-In Card** with `Scan with Camera` video scanner preview + monospace `Enter 16-character ticket code or paste QR payload...` form + `Verify & Check In` button, and **Confirmed Attendees Roster Table** (Attendee Name/Email, City, Booked At, `Checked in` emerald badge vs `Awaiting check-in`, and `Report` button).
```

---

### Prompt Group D: Admin Moderation Console (`/admin/*` 9 Views)
```text
Using the VIBEMEET Design System above, generate the cohesive Admin Console Layout (`AdminSidebar` 256px sticky left sidebar on Desktop, horizontal pill strip on Mobile) covering:

- Sidebar items: `Overview`, `Users`, `Organizers`, `Applications`, `Events`, `Bookings`, `Reports & Moderation`, `Moderation Logs`, `Settings`, plus `Logout`.
1. ADMIN OVERVIEW (`/admin`): 6 KPI cards (`Total Users`, `Total Organizers`, `Total Events`, `Upcoming Events`, `Pending Event Approvals`, `Open Reports`), `Platform Activity Overview` stats card, `Recent Moderation Actions` feed.
2. USERS (`/admin/users`) & ORGANIZERS (`/admin/organizers`): Search + Role/Status dropdown filters, data table/cards with `View` Details Modal, `Make Organizer` / `Make User`, `Suspend` / `Reactivate` (`ConfirmDialog` requiring moderation reason).
3. ORGANIZER APPLICATIONS (`/admin/applications`): Status tabs (`Pending Review`, `All`, `Approved`, `Rejected`), application list with `View` detail modal (`applicant`, `contact`, `website`, `experience`, `reason`), `Approve` & `Reject` (required reason) confirmation dialogs.
4. EVENT MODERATION (`/admin/events`): Status tabs (`All`, `Pending Review`, `Published`, `Draft`, `Rejected`, `Cancelled`, `Completed`), search & category filters, event inspection cards with `Details` modal, `Approve`, `Reject`, `Take Down`.
5. BOOKINGS (`/admin/bookings`): Search + `Confirmed`/`Cancelled` filter, table (`Attendee`, `Event`, `Capacity X/Y`, `Booked Date`, `Confirmed + Checked In` badges, `View` read-only detail modal, `Cancel` with required reason).
6. REPORTS (`/admin/reports`) & MODERATION LOGS (`/admin/logs`): Filterable Reports Queue (`open`, `under_review`, `resolved`, `dismissed`) w/ `Review` / `Resolve` / `Dismiss` buttons + multi-filter Audit Logs table (`Search`, `Action Type`, `Target`, `Admin`, `Start Date`, `End Date`).
7. ADMIN SETTINGS (`/admin/settings`): Admin profile summary card w/ `Sign Out`, reusable `ProfileForm` card, and `Change Password` form (`Current Password`, `New Password`, `Confirm New Password`, `Update Password`).
```
