# VibeMeet — Google AI Studio UI Migration & Functional Integration Audit

> **Status:** Phase 1 Inspection Complete — Source of Truth for Next.js 14 Migration  
> **AI Studio Source Directory:** `vibemeet/` (`C:\Users\vedant\OneDrive\Desktop\Hobby Dating App\vibemeet`)  
> **Target Application Directory:** `frontend/` (Next.js 14 App Router + Express/MongoDB/Socket.io Backend)

---

## 1. Framework & Dependency Comparison

| Aspect | AI Studio Export (`vibemeet/`) | Existing Production Frontend (`frontend/`) | Migration Strategy |
| :--- | :--- | :--- | :--- |
| **Framework** | Vite 8 + React 19 SPA (`src/App.tsx` single-file role switcher) | Next.js 14 App Router (`src/app/**`) + React 18 | Port visual components & JSX layout structures directly into Next.js App Router pages & `'use client'` components; **never** replace Next.js routing or AuthContext with SPA state switching. |
| **Language** | TypeScript (`.ts` / `.tsx`) | JavaScript (`.js`) | Port components cleanly into `.js` modules following existing repository conventions. |
| **Styling** | Tailwind CSS v4 (`@import "tailwindcss";` + `--vm-*` CSS variables) | Tailwind CSS v3 (`tailwind.config.js` + `globals.css`) | Update `globals.css`, `tailwind.config.js`, and `layout.js` with exact `--vm-*` tokens (`#F8F5EE`, `#123524`, `#0D261A`, `#B5F261`, pastel accents) while preserving semantic aliases temporarily for smooth transition. |
| **Typography** | Google Fonts: `DM Sans` (body), `Plus Jakarta Sans` (display headings), `JetBrains Mono` (`.font-mono-num`) | `next/font/google` (`Bricolage_Grotesque`, `Plus_Jakarta_Sans`, `Source_Code_Pro`) | Switch `layout.js` `next/font/google` imports to `DM_Sans`, `Plus_Jakarta_Sans`, and `JetBrains_Mono`, mapped to `--font-body`, `--font-display`, `--font-mono`. |
| **Icons & Motion** | `lucide-react` (and unused `motion` dependency) | `lucide-react` | Keep `lucide-react` everywhere; no extra runtime dependencies required. |
| **Data & Auth** | `src/data/mockData.ts` + hardcoded `DEMO_CREDENTIALS` + local React state | Real REST APIs (`src/services/*.js`), `AuthContext`, JWT + HttpOnly cookies, Admin 2FA, Socket.io | **Strict Rule:** Zero mock data or hardcoded `DEMO_CREDENTIALS` in production pages. All data reads/writes must continue calling existing services and respecting backend contracts. |

---

## 2. Design System & Visual Tokens (`vibemeet/` Source of Truth)

- **Background Canvas:** `#F8F5EE` (Warm Cream `--vm-cream`)
- **Primary Brand Ink / Dark Surface:** `#123524` (Deep Forest `--vm-forest`) & `#0D261A` (Deepest Forest `--vm-forest-deep` footer/modal backdrop)
- **Primary Action Accent:** `#B5F261` (Electric Lime `--vm-lime`, hover `#C6F67F`) with `#123524` dark bold typography
- **Pastel Card Accents (Highlights, Badges, KPIs):**
  - Lilac `#C4BFF8` (`--vm-lilac`)
  - Butter Yellow `#FDE69A` (`--vm-butter`)
  - Sky Blue `#C5E0FD` (`--vm-sky`)
  - Mint Green `#C6E9D1` (`--vm-mint`)
  - Soft Citrus `#F7BA89` (`--vm-citrus`)
  - Dusty Rose `#F6C5CC` (`--vm-rose`)
- **Surface Geometry:** White cards (`bg-white border border-[#123524]/12`), `rounded-3xl` / `rounded-[28px]` / `rounded-[32px]` containers, `rounded-full` pill buttons/tabs/badges, `h-16` sticky translucent `#F8F5EE]/95` header with centered forest pill nav links.

---

## 3. Screen-to-Route Mapping (AI Studio → Next.js App Router)

| AI Studio Screen / Component | Next.js Route (`frontend/src/app/...`) | Backend Integration & Preserved Rules |
| :--- | :--- | :--- |
| `Navbar` & `Footer` | `components/layout/Navbar.js`, `Footer.js` | Preserve role-based navigation links, live `NotificationBell`, `logout()` + `disconnectSocket()`, `SUPPORT_CONTACT` placeholders (`emailHref`/`phoneHref`), and functional `supportService.requestCallback` modal. |
| `HomePage` | `/` (`app/page.js`) | Live `eventService.getEvents()` upcoming activities, `VibeMeetLogo`, `HERO_IMAGES.socialMeetup` (`/images/hero/social-meetup-hero.webp`), floating `QR Verified` & `Mutual Match` preview overlays, `Pick Your Vibe` strip, 3 numbered pastel pillars (`01/02/03`), dark forest `How It Works` 3-step cards, Testimonials, Citrus CTA banner. |
| `ExploreEventsPage` + `EventCard` | `/events` (`app/events/page.js`) + `components/events/EventCard.js` | Live search, category chips aligned to `EVENT_CATEGORIES` (10 backend enums), city filter, date filters, free/paid toggle, sort, server pagination, and category-specific local WebP fallbacks via `getEventCoverImage()`. |
| `EventDetailsPage` | `/events/[eventId]/page.js` | Live `eventService.getEventById`, `paymentService` / `bookingService` (`requiresPayment` / `pending_payment` reservation hold — no fake payment confirmation!), QR booking status (`confirmed` vs `pending_payment`), feedback eligibility (`FeedbackPromptCard`), and safety links. |
| `AboutPage`, `FaqsPage`, `ContactPage`, `SafetyGuidelinesPage` | `/about/page.js`, `/faqs/page.js`, `/contact/page.js`, `/safety/page.js` | Add `/about`, `/faqs`, `/contact` routes styled per `InfoPages.tsx` so every Footer & Navbar link resolves inside Next.js; wire `/contact` callback form to `supportService.requestCallback`. Preserve `/safety`. |
| `LoginPage`, `SignUpPage`, `ForgotPasswordPage`, `EmailVerificationPage` | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | Preserve real JWT login, `?deactivated=true` / `?deleted=true` notices, Admin 2FA (`otpToken` challenge), registration validation (`gender`, `connectionPreference`, `interests`), and token-based `/verify-email?token=...` & `/reset-password?token=...` (keeping Resend Verification & real error states — no `482910` preview bypass). |
| `PreferencesPage` (Onboarding) | `/onboarding/page.js` | Adapt AI Studio `PreferencesPage` aesthetics while persisting required onboarding fields (`locality`, `interests`, `connectionPreference`, `privacy`, `onboardingCompleted: true`) via `userService`. |
| `MemberDashboardPage`, `MyBookingsPage`, `QrTicketPage` | `/dashboard/page.js` | Unified Member Hub styled after `MemberDashboardPage`: `#123524` greeting banner with avatar & quick actions, Upcoming & Past bookings including `pending_payment` state, inline/modal QR Ticket Pass (`QrPassSvg` styling around real QR token data), post-event `Open 24h Mixer` banner, feedback prompt, notifications summary. |
| `ProfileEditPage`, `SettingsPasswordPage`, `ReportBlockPage` | `/profile/page.js` | Tabbed profile & safety workspace: view/edit profile + Cloudinary `profilePicture` upload, Interests/Connection Preference (`USER_GENDERS`, `SUPPORTED_INTERESTS`), granular Privacy toggles, Change Password (`PATCH /api/auth/password`), Blocked Users unblock list, Account Safety deactivation/deletion (`AccountSafetyModal`). |
| `PostEventMixerPage`, `PrivateChatPage` | `/events/[eventId]/mixer/page.js`, `/matches/page.js`, `/chat/page.js` | Preserve checked-in attendee privacy (one-way tags hidden until mutual match), mutual match modal + celebration, real Socket.io chat (`join_conversation`, `send_message`, `typing`, `mark_read`), block/report actions (`ReportModal`, `PublicProfileModal`), and 24-hour eligibility notices. |
| `MeetupFeedbackPage` | `components/feedback/FeedbackPromptCard.js` | Adapt styling to dark forest / pastel rating UI while preserving existing backend fields (`rating`, `connectionHelpfulness`, `comment`, `improvementSuggestion`). |
| `OrganizerWorkspace` + `OrganizerDashboardPages` + `OrganizerOpsPages` | `/organizer/page.js`, `/organizer/events/[eventId]/page.js`, `/become-organizer/page.js`, `components/events/EventFormModal.js` | Preserve role guard (`organizer`/`admin`), pending approval status message + admin console link (for admins), event create/edit modal, event attendee management, camera/code QR scanner (`checkInAttendee`), booking/payment visibility, and `/become-organizer` (`refreshUser()`). |
| `AdminWorkspace` + `AdminCorePages` + `AdminOpsPages` | `components/admin/AdminSidebar.js`, `components/auth/AdminRoute.js`, `/admin/**` (`/admin`, `/admin/users`, `/admin/organizers`, `/admin/applications`, `/admin/events`, `/admin/bookings`, `/admin/feedback`, `/admin/reports`, `/admin/logs`, `/admin/settings`) | Apply `#123524` sticky Admin Sidebar (`#B5F261` active pills + live badges) & mobile top drawer; restyle all 10 existing admin routes cleanly while keeping real moderation actions, `profilePicture` field, booking `paymentStatus`/`amountPaid`/`refundStatus`, 15-min inactivity lock modal, audit logs, and Admin 2FA setup/recovery/disable controls in `/admin/settings`. |

---

## 4. Intentional Exclusions & Integration Guards

1. **No AI Studio Mock Credentials:** `DEMO_CREDENTIALS` quick-login buttons and preview verification codes (`482910`) from `vibemeet/` MUST NOT be shipped in `/login` or `/verify-email`.
2. **Backend Enum Alignment:** Keep category/interest filters mapped to the 10 verified backend `EVENT_CATEGORIES` (`Running, Hiking, Badminton, Football, Cricket, Cycling, Padel, Climbing, Cooking, Other`) and `SUPPORTED_INTERESTS` (25 interests) rather than inserting unsupported backend enums (`Coffee`, `Yoga`, `Board Games` unless only used as display/interest tags where valid).
3. **Real Payment Honesty:** Retain `requiresPayment` & `pending_payment` handling — never render fake UPI/Card payment success forms that simulate confirmed payment without backend verification.
4. **Local Stock Media + User Uploads:** Continue serving `frontend/public/images/hero/social-meetup-hero.webp` and `frontend/public/images/categories/*.webp` via `frontend/src/constants/media.js` and preserve Cloudinary user `profilePicture` and event `coverImage` URLs.

---

## 5. Execution Sequence

1. **Design Tokens, Fonts & Shared Chrome:** `layout.js`, `globals.css`, `tailwind.config.js`, `VibeMeetLogo.js`, `Button.js`, `Card.js`, `BackButton.js`, `Modal.js`, `ConfirmDialog.js`, `LoadingState.js`, `ErrorState.js`, `EmptyState.js`, `Navbar.js`, `Footer.js`, `EventCard.js`.
2. **Public, Auth & Onboarding Screens:** `/`, `/events`, `/events/[eventId]`, `/about`, `/faqs`, `/contact`, `/safety`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/onboarding`.
3. **Member, Social & Organizer Experience:** `/dashboard`, `/profile`, `/events/[eventId]/mixer`, `/matches`, `/chat`, `/notifications`, `/become-organizer`, `/organizer`, `/organizer/events/[eventId]`, `EventFormModal.js`, `FeedbackPromptCard.js`, `PublicProfileModal.js`, `ReportModal.js`, `AccountSafetyModal.js`.
4. **Admin Workspace & Console:** `AdminSidebar.js`, `admin/layout.js`, `AdminRoute.js`, and all 10 `/admin/*` pages.
5. **Verification & Final Report:** `frontend` production build (`npm run build`), `backend` full test suite (`npm test`), route smoke check, and `frontend/docs/AI_STUDIO_MIGRATION_REPORT.md`.
