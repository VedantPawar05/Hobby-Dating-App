# 05 — Staged Stitch Integration Plan, Dependencies & Assets

Recommended execution roadmap for migrating the existing Next.js application inside `frontend/src/` to the **VibeMeet** design system cleanly, safely, and without breaking existing authentication, validation, or Socket.io/REST behavior.

---

## 1. Dependencies & Asset Preparation Checklist

1. **Dependencies (`frontend/package.json`):**
   - **No new runtime packages strictly required!** `lucide-react ^0.468.0`, `tailwindcss ^3.4.17`, `axios`, `socket.io-client`, and Next `14.2.23` (`next/font/google`) are already installed.
   - *(Optional)* `@tailwindcss/forms` devDependency if we want Tailwind CDN's `?plugins=forms` focus/checkbox resets verbatim; alternatively, keep explicit borders/padding in `Input.js` and checkboxes to avoid unintended regression across existing forms.
   - **Do NOT install** `unpkg.com/lucide` or `cdn.tailwindcss.com` scripts from the Stitch HTML files — those were static HTML preview shims only.
2. **Fonts (`frontend/src/app/layout.js` + `tailwind.config.js`):**
   - Import `Mulish` (`700`, `800`), `Instrument_Sans` (`400`, `500`, `600`, `700`), and `Source_Code_Pro` (`500`, `600`, `700`) via `next/font/google` CSS variables (`--font-display`, `--font-body`, `--font-mono`).
3. **Tailwind Tokens (`frontend/tailwind.config.js` + `globals.css`):**
   - Merge all VibeMeet semantic tokens from `vibemeet_master_design_system.md` (`warm-off-white`, `emerald-primary`, `deep-emerald`, `sage-secondary`, `charcoal-text`, `muted-text`, `warm-amber`, `coral-match`, `light-*`, custom border radii `4/8/12/16/24/9999px`) while **keeping existing `brand-*` and `surface-*` keys** as aliases during incremental migration so no unmigrated page breaks mid-integration!
4. **Visual Assets (`lh3.googleusercontent.com/aida/...` — 6 Unique URLs):**
   - In `homepage_*`, `explore_events_*`, `event_details_*`, `post_event_mixer_*`, and `admin_event_moderation`, Stitch uses 6 `lh3.googleusercontent.com` stock photography URLs.
   - **Recommendation:** Download/save local fallback/marketing photos under `frontend/public/images/` (`hero-run-coffee.jpg`, `category-running.jpg`, `category-climbing.jpg`, `category-hiking.jpg`, `category-padel.jpg`, `category-cooking.jpg`) rather than depending on third-party Stitch CDN links (`lh3.googleusercontent.com`) that could expire; keep real user-uploaded Cloudinary photos (`User.profilePicture`) and organizer-supplied `event.coverImage` URLs as primary sources with category fallback styling.
5. **Reference Cleanup Before/After Integration:**
   - Never leave static HTML `.html` anchor paths (`../login-desktop/LoginDesktop.html`), Stitch debug state toggle bars (`Loaded / Loading / Empty / Error`), or placeholder copy (`[Official Support Email Placeholder]`, `illustrative only`, `Ricoz`) in production TSX/JSX components.

---

## 2. Recommended Phased Implementation Order (6 Batches)

### **Batch 1 — Design Foundation, Brand Shell & Public Discovery** *(Recommended First Batch)*
Low-risk, high-impact visual foundation affecting every route without touching authenticated business logic:
1. **Design Tokens & Fonts:** Update `frontend/tailwind.config.js`, `frontend/src/app/globals.css`, and `frontend/src/app/layout.js` (Google Fonts via `next/font/google`, `#F7F8F4` warm off-white canvas).
2. **Core Common Primitives & Branding:**
   - Create `frontend/src/components/common/VibeMeetLogo.js`.
   - Restyle `Button.js`, `Input.js`, `Card.js`, `Modal.js`, `ConfirmDialog.js`, `StatusBadge.js`, `PaginationBar.js`, `BackButton.js`, `LoadingState.js`, `EmptyState.js`, `ErrorState.js`.
   - Restyle `Navbar.js`, `Footer.js`, and `NotificationBell.js` (preserve all existing role nav links + dropdown + 30s polling).
3. **Homepage (`/`):** Restyle `frontend/src/app/page.js` using `homepage_desktop` / `homepage_mobile` layout, preserving live `eventService.getEvents({ limit: 6 })`.
4. **Explore Events & Event Details (`/events`, `/events/[eventId]`):**
   - Restyle `EventCard.js`, `EventFilters.js`, `events/page.js`, and `events/[eventId]/page.js` (preserve `activityType` filter + 10 backend `EVENT_CATEGORIES`; hide `Cancel Booking` when `checkedIn=true`).

### **Batch 2 — Authentication & Password Recovery Flows**
1. **Login (`/login`) & Registration (`/register`):**
   - Restyle `(auth)/login/page.js` (remove `"Sign In to Ricoz"`, add `Show password` toggle + `"Forgot Password?"` link).
   - Restyle `(auth)/register/page.js`, `ProfilePhotoUpload.js`, `HobbyTagSelector.js`, `ConnectionPreferenceSelector.js` (keep `mode="deferred"`, max 20 of 25 hobbies, 18+ validation).
2. **New Auth Routes Mapped to Ready Backend APIs:**
   - Extend `auth.service.js` with `forgotPassword` & `resetPassword`.
   - Create `frontend/src/app/(auth)/forgot-password/page.js` (`forgot_password_desktop/mobile`) & `frontend/src/app/(auth)/reset-password/page.js` (`reset_password_desktop/mobile`).

### **Batch 3 — Member Hub, Bookings, QR Passes & Notifications**
1. **Member Hub (`/dashboard`):** Restyle welcome banner, `ProfileCompletionCard`, booking tabs (`Upcoming`, `Past`, `Cancelled` synced cleanly to existing `bookings`), QR Check-In Pass modal (`qr_ticket_desktop/mobile`), and `My Submitted Reports` section using VibeMeet tokens.
2. **Notifications (`/notifications`):** Restyle `(main)/notifications/page.js` keeping `All` / `Unread`, `Mark all read`, and Trash delete action.
3. **Report Modal (`ReportModal.js`) & Optional Static Safety Route:** Restyle `ReportModal.js` using `report_user_event_*` card styling; optionally add `(main)/safety/page.js` (`safety_guidelines_desktop/mobile`) after replacing support email/phone placeholders.

### **Batch 4 — Social Core: 24h Mixer, Mutual Matches & Private Real-Time Chat**
1. **24h Post-Event Mixer (`/events/[eventId]/mixer`) & Match Reveal Modal:** Restyle `AttendeeCard.js`, `MixerCountdown.js` (`Source Code Pro`), `not_started` / `expired` / `ineligible` guards, and the `Mutual Match Reveal` modal (`coral-match` celebration + direct `Start Chatting` CTA → `/chat?matchId=...`).
2. **Mutual Matches (`/matches`):** Restyle match cards (replacing `"Ricoz Member"` copy with VibeMeet), preserve `PaginationBar`.
3. **Private Chat (`/chat`):** Restyle split-pane layout (`chat_desktop`) & existing `mobileView` list/thread views (`chat_list_mobile` + `chat_conversation_mobile`), preserving Socket.io typing indicator, read checkmarks, date separators, and block protections.

### **Batch 5 — Profile, Privacy Controls, Blocking & Account Safety (`/profile`)**
1. Restyle `(main)/profile/page.js` sub-navigation (`Overview`/`Profile Details`, `Privacy Controls`, `Blocked Users`, `Account Security`).
2. Restyle `ProfileForm.js`, `PrivacySettingsForm.js`, `BlockedUsersList.js`, and **preserve & restyle `AccountSafetyModal.js`** (missing from Stitch export!).

### **Batch 6 — Organizer Studio (`/organizer*`) & Admin Console (`/admin/*`)**
1. **Become Organizer (`/become-organizer`) & Organizer Studio (`/organizer`, `/organizer/events/[eventId]`):**
   - Restyle application lifecycle banner + form + history.
   - Restyle `/organizer` KPI strip + filterable list + `EventFormModal.js` (**remove invalid `Published` status option** and bind category select strictly to `EVENT_CATEGORIES`).
   - Restyle `/organizer/events/[eventId]` two-part QR scanner (camera + 16-char manual code) + attendee roster table.
2. **Admin Console (`/admin/*` — All 9 Routes):**
   - Restyle `AdminSidebar.js` (`VibeMeet Admin Console`), `AdminRoute.js` (remove `"Ricoz Club"` copy), and all 9 admin pages + `admin_management_cards_mobile` responsive card pattern while preserving `Cancel Booking`, `Change Password`, `role` updates, and multi-filter audit logs.

*(Final Verification after each batch: `npm run build` inside `frontend/` + manual responsive & role-permission walkthrough on `390px` mobile and `1440px` desktop.)*
