# 03 — Component Mapping & Design Token Migration

Maps Stitch HTML visual primitives and `vibemeet_master_design_system.md` tokens onto `frontend/src/components/` and `frontend/tailwind.config.js`.

---

## 1. Design Token Mapping (`tailwind.config.js` & `globals.css`)

| Design Element | Existing `frontend/tailwind.config.js` | VibeMeet Export (`vibemeet_master_design_system.md` + inline HTML) | Migration Action |
|---|---|---|---|
| **Page Canvas** | `surface-50` (`#f8fafc`) | `warm-off-white` (`#F7F8F4`) | Update `globals.css` `body` + add `'warm-off-white': '#F7F8F4'` token (keep `surface` alias backward-compatible). |
| **Primary Brand Accent** | `brand-600` (`#059669`), `brand-700` (`#047857`), `brand-900` (`#064e3b`) | `emerald-primary` (`#059669`), `primary-40` (`#006C4A` AA white text), `deep-emerald` (`#064E3B`) | Add VibeMeet semantic tokens (`emerald-primary`, `deep-emerald`, `sage-secondary: #ECF3ED`, `charcoal-text: #17231F`, `muted-text: #66736C`, `warm-amber: #F2B66D`, `coral-match: #F47778`, `light-*` scale). |
| **Borders / Dividers** | `border-surface-200` (`#e2e8f0`) | `neutral-90` / `light-outline-variant` (`#D8E6DF`), `neutral-80` (`#BCCAC3`) | Switch elevated cards/inputs to `border-[#D8E6DF]` (`border-light-outline-variant`). |
| **Fonts** | System sans + default mono | **Mulish** (display/headlines 700–800), **Instrument Sans** (body/UI 400–700), **Source Code Pro** (QR codes & `HH:MM:SS` timers) | Load all 3 via `next/font/google` inside `frontend/src/app/layout.js` (preferred over CDN `<link>`). |
| **Icons** | `lucide-react ^0.468.0` | `lucide@latest` (`data-lucide="..."`) | Zero new icon packages needed! Map all 50 `data-lucide` names directly to `lucide-react` React components (e.g. `heart-handshake` -> `HeartHandshake`, `panel-left-close` -> `PanelLeftClose`, `wifi-off` -> `WifiOff`). |
| **Tailwind Forms Plugin** | Not installed in `package.json` | CDN includes `?plugins=forms,container-queries` | Either install `@tailwindcss/forms` OR keep explicit input/select utility classes (`px-3.5 py-2.5 border rounded`) to match existing `Input.js`. |

---

## 2. Stitch `components/*.html` Reference Gap vs. Existing `src/components/`

Notice `vibemeet_master_design_system.md` (lines 290–298) lists 9 `@components/*.html` sticker-sheet files (`alert.html`, `badge.html`, `button.html`, `card.html`, `input-field.html`, `modal.html`, `navigation.html`, `skeleton.html`, `typography.html`). **Those files are not present inside `stitch_vibemeet_design_system/`.** All canonical styles live inline in the 75 HTML screens and map directly to existing React components:

| UI Component / Role | Existing React File (`frontend/src/components/...`) | Stitch HTML Source Equivalent(s) | Required Update During Integration |
|---|---|---|---|
| **Logo Lockup (`VibeMeetLogo`)** | Inline `<span>H</span>` in `Navbar.js` & auth pages | `36×36`/`40×40` `rounded-md` `#059669` square + geometric `"V"` pin SVG + `VIBEMEET` Mulish 800 wordmark | Extract shared `<VibeMeetLogo />` component into `components/common/VibeMeetLogo.js` for Navbar, Auth, Organizer & Admin sidebars, and Footer. |
| **Main Navbar** | `layout/Navbar.js` | Headers in `homepage_*`, `explore_events_*`, `my_hub_*` | Restyle with `#FFFFFF` / `border-[#D8E6DF]`, `h-16` (`navbar-height`), active emerald indicator, mobile drawer; **keep** existing role links (`My Hub`, `Matches`, `Messages`, `Host Events`/`Organizer`, `Admin`), `NotificationBell`, Profile avatar link, and `Logout`. |
| **Footer** | `layout/Footer.js` | Footers in `homepage_desktop`, `safety_guidelines_desktop` | Restyle to VibeMeet links & colors; strip `[Official Support Email Placeholder]`. |
| **Buttons** | `common/Button.js` | `bg-light-primary` (`#006C4A`), `bg-emerald-primary`, `bg-sage-secondary`, outline & danger buttons | Update palette tokens, `rounded` (`8px`)/`rounded-md` (`12px`), `120ms` transition; keep `loading` spinner prop & disabled states. |
| **Inputs / Fields** | `common/Input.js` | Form inputs in `login_*`, `registration_*`, `create_event_*` | Update label typography (`label-md` / `12px`), border `#D8E6DF`, focus ring `#059669`, and inline error text `#BA1A1A`. |
| **Cards** | `common/Card.js` | Elevated white cards (`rounded-lg` `16px`, `1px solid #D8E6DF`, subtle resting shadow + hover lift) | Restyle `Card`, `CardHeader`, `CardBody`, `CardFooter` tokens cleanly. |
| **Modals & Confirms** | `common/Modal.js`, `common/ConfirmDialog.js` | Modals in `admin_user_management`, `admin_event_moderation`, `admin_organizer_applications`, `qr_ticket_*`, `mutual_match_reveal_*` | Align backdrop (`#17231F/40`, remove `backdrop-blur` per design doc guardrail!), `rounded-xl` (`24px`), crisp `1px` border. |
| **Status Badges** | `admin/StatusBadge.js` | Status pills across `my_bookings_*`, `organizer_application_*`, `admin_*` | Update colors to VibeMeet palette (`primary-95`/`#064E3B`, `tertiary-95`/`#472A00`, `coral-95`/`#640915`, `error-95`/`#690005`). |
| **Feedback / Async States** | `common/LoadingState.js`, `EmptyState.js`, `ErrorState.js`, `BackButton.js`, `PaginationBar.js` | Edge state cards in `*_edge_states_mobile`, `explore_events_desktop`, `my_hub_*` | Restyle existing components with VibeMeet `sage-secondary` icon wells, `#F7F8F4`/`#FFFFFF` surfaces, and `Error` (`#FFEDEA`/`#BA1A1A`) tokens. |
| **Notification Bell Popover** | `notifications/NotificationBell.js` | **Missing popover in Stitch** (bell links directly to `/notifications`) | Preserve `NotificationBell.js` interactive dropdown & 30s unread polling; restyle badge dot (`coral-match` `#F47778`) & dropdown surface (`#FFFFFF` + `#D8E6DF`). |
| **Event Card & Filters** | `events/EventCard.js`, `events/EventFilters.js` | Cards & filter bar in `homepage_desktop`, `explore_events_desktop/mobile` | Match Stitch clean white image card (`rounded-lg`, warm-amber scarcity pill `X spots left`), keep gradient fallback when `coverImage` is empty, keep `activityType` filter input. |
| **Mixer & Match UI** | `mixer/AttendeeCard.js`, `mixer/MixerCountdown.js` | `post_event_mixer_desktop/mobile`, `mutual_match_reveal_desktop/mobile` | Apply `Source Code Pro` (`mono-md` `tabular-nums`) countdown badge in `tertiary-95` (`#FFEEDE`), restyle `AttendeeCard`, restyle Match Reveal modal w/ `coral-match` celebration accent & add direct `Start Chatting` CTA (`/chat?matchId=...`). |
| **Profile Suite** | `ProfileForm.js`, `ProfilePhotoUpload.js`, `ProfileCompletionCard.js`, `HobbyTagSelector.js`, `ConnectionPreferenceSelector.js`, `PrivacySettingsForm.js`, `BlockedUsersList.js`, `AccountSafetyModal.js` | `profile_*`, `edit_profile_*`, `privacy_settings_*`, `blocked_users_*` *(AccountSafetyModal omitted in Stitch)* | Restyle all 8 existing components cleanly to VibeMeet tokens! Keep 25 `SUPPORTED_INTERESTS` & max-20 logic in `HobbyTagSelector.js`. |
| **Organizer Studio** | `organizer/EventFormModal.js`, `organizer/page.js`, `organizer/events/[eventId]/page.js` | `organizer_dashboard_*`, `event_management_*`, `create_event_*`, `edit_event_*`, `attendee_management_*`, `qr_check_in_*` | Introduce optional `OrganizerSidebar` shell or top KPI + section layout; **fix** `EventFormModal` to remove invalid `Published` status option (keep `draft` & `pending`!). |
| **Admin Console** | `admin/AdminSidebar.js`, `auth/AdminRoute.js` | `admin_dashboard`, `admin_dashboard_mobile`, all `admin_*` screens | Restyle sticky `256px` `AdminSidebar` (`VIBEMEET Admin Console` replacing `Ricoz Moderation`), add optional desktop collapse & mobile slide-over drawer matching Stitch. |
| **Safety Report Modal** | `common/ReportModal.js` | `report_user_event_desktop/mobile` | Keep modal trigger ergonomics across `/events/[eventId]`, `/events/[eventId]/mixer`, `/organizer/events/[eventId]`; update typography, radio/select presets, and `coral`/`error` safety accent. |
