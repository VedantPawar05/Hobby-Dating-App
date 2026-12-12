# 01 — System Overview: Hobby Dating (`Ricoz` / Target Stitch Brand: VIBEMEET)

> Reverse-engineered directly from the existing `frontend/` (Next.js 14 App Router) and `backend/` (Node.js + Express + MongoDB + Socket.io) repository. Does not assume unbuilt features exist.

---

## 1. Platform Concept & Core Lifecycle

Hobby Dating is an **activity-first social discovery and dating platform**. Instead of cold swiping, users discover real-world group hobbies and sports, reserve a spot, verify in-person attendance via QR check-in, and unlock a time-boxed **24-hour Post-Event Mixer**. Only checked-in attendees of the same completed event who mutually tag each other unlock a **Mutual Match** and **Private Real-Time Chat**.

**End-to-End Core Flow:**
```text
Discover Events (/events)
  → View Event & Book Spot (/events/[eventId])
    → Generate QR Ticket (/dashboard)
      → Organizer Verifies Attendance (/organizer/events/[eventId])
        → Post-Event 24h Mixer Unlocks (/events/[eventId]/mixer)
          → Private One-Way Tagging → Mutual Tag Creates Canonical Match
            → Matches Reveal (/matches)
              → Real-Time Private Chat (/chat)
```

---

## 2. Technology Stack (Verified)

| Layer | Technology & Version (`package.json`) | Notes |
|---|---|---|
| Frontend Framework | Next.js `14.2.23` (App Router), React `18.3.1` | CSR client components (`'use client'`), no SSR auth gating (`localStorage` + Axios) |
| Styling & Icons | Tailwind CSS `3.4.17`, `lucide-react ^0.468.0` | Custom `brand` (emerald/teal) and `surface` (slate) palette in `tailwind.config.js` |
| HTTP & Real-Time Client | `axios ^1.7.9`, `socket.io-client ^4.8.4` | Bearer token via `localStorage` + `withCredentials: true` cookies |
| Backend Runtime | Node.js (`>=18.0.0`), Express `^4.21.2` | ESM (`"type": "module"`), entry `backend/src/server.js` |
| Database & ODM | MongoDB Atlas / MongoDB + Mongoose `^8.9.5` | `autoIndex` disabled in prod (`npm run db:indexes` script) |
| Validation & Security | `zod ^4.6.7`, `helmet ^8.0.0`, `bcryptjs ^3.0.3`, `jsonwebtoken ^9.0.3`, `cookie-parser ^1.4.7`, `cors ^2.8.5` | Express XSS/NoSQL/depth sanitizer middleware, independent IP & account rate limiters |
| QR & Media | `qrcode ^1.5.4` (backend PNG Data URL), Cloudinary (`STORAGE_PROVIDER=cloudinary`) | Photos stored on Cloudinary, not MongoDB |
| Real-Time Server | `socket.io ^4.8.4` | Room authorization & participant checks on connect/join/typing/send |
| Automated Testing | Backend: `vitest ^5.1.0` + `supertest ^7.0.0`; Frontend: **None configured** | `frontend/package.json` has only `dev`, `build`, `start` |

---

## 3. Branding Reality vs. Google Stitch Target Identity

- **Current Codebase Copy:** Mostly **Hobby Dating** (`Navbar.js`, `Footer.js`, `page.js`, `(auth)/register/page.js`, `ReportModal.js`, `AccountSafetyModal.js`), with legacy **Ricoz** copy remaining in:
  - `frontend/src/app/(auth)/login/page.js`: `"Sign In to Ricoz"` button
  - `frontend/src/app/(main)/matches/page.js`: `"Ricoz Member"`, `"shared Ricoz activity"`
  - `frontend/src/components/admin/AdminSidebar.js`: `"Ricoz Moderation"`
  - `frontend/src/components/auth/AdminRoute.js`: `"Ricoz Club administrators"`
  - `frontend/src/app/(main)/become-organizer/page.js` and `backend/package.json` (`"ricoz-backend"`)
- **Google Stitch Target Brand Identity:** **VIBEMEET** — Activity-First Community & Intentional Dating (see `07_DESIGN_SYSTEM_AND_COMPONENTS.md` and `10_GOOGLE_STITCH_MASTER_PROMPT.md`).

---

## 4. User Roles, Permissions & Navigation Matrix

The backend enforces roles `user` (Member), `organizer`, and `admin` (`backend/src/constants/user.constants.js`). Account states also include `isActive` (true/false) and `deletedAt` (soft-tombstone for permanent deletion).

### 4.1 Guest / Logged-Out Visitor
- **Accessible Pages:** `/` (Home), `/login`, `/register`, `/events`, `/events/[eventId]`.
- **Restricted Behavior:**
  - Visiting any `ProtectedRoute` page (`/dashboard`, `/matches`, `/chat`, `/profile`, `/notifications`, `/become-organizer`, `/organizer`, `/organizer/events/[eventId]`, `/events/[eventId]/mixer`) redirects to `/login?redirect=<encodedPathname>`.
  - Visiting any `/admin*` page redirects to `/login?redirect=<encodedPathname>`.
  - Clicking **Book My Spot**, **Report Event**, or **Report Host** on `/events/[eventId]` redirects to `/login?redirect=/events/[eventId]`.
- **Visible Header Navigation (`Navbar.js`):**
  - Logo (`Hobby Dating` / `H` mark), `Home` (`/`), `Explore` (`/events`), `Log in` (`/login`), `Join` (`/register`).

### 4.2 Registered Member (`role: 'user'`)
- **Accessible Pages:** All Guest pages PLUS `/dashboard` (My Hub), `/profile`, `/matches`, `/chat`, `/notifications`, `/become-organizer`, `/events/[eventId]/mixer` (only if confirmed + QR checked-in booking exists for that event).
- **Capabilities:**
  - Edit own profile, upload/remove profile photo, manage privacy (`public`, `members_only`, `matches_only`, `showCity`, `showInterests`, `allowDiscovery`), block/unblock users, deactivate/delete own account.
  - Book and cancel (prior to start & prior to check-in) published events; view QR check-in pass modal.
  - Enter active 24h Post-Event Mixer, privately tag other checked-in & discoverable non-blocked attendees, view revealed mutual matches, chat in real time with matches.
  - Receive, read, mark-read, and delete notifications; submit safety reports (`user`, `event`, or `message` on backend; `user`/`event` on frontend UI).
  - Submit Organizer Application (`/become-organizer`) and view application history.
- **Restricted Behavior:**
  - Visiting `/organizer` or `/organizer/events/[eventId]` renders the `"Organizer Access Required"` guard card with CTAs to `/become-organizer` or `/events`.
  - Visiting `/admin*` renders `"Admin Access Restricted"` (`AdminRoute.js`).
  - Cannot publish events or check in attendees (`403` on backend).
- **Visible Header Navigation:**
  - `Home`, `Explore`, `My Hub` (`/dashboard`), `Matches` (`/matches`), `Messages` (`/chat`), `Host Events` (`/become-organizer`), `NotificationBell` (dropdown + unread badge), Profile Avatar Circle (`/profile`), `Sign out` (`LogOut` button).

### 4.3 Organizer (`role: 'organizer'`)
- **Status Transition:** Granted either when an Admin approves an Organizer Application (`PATCH /api/admin/organizer-applications/:applicationId/approve`) OR when an Admin promotes a user (`PATCH /api/admin/users/:userId/role`). Note: `/become-organizer` automatically calls `checkAuth()` if `latestApplication.status === 'approved'` while `user.role === 'user'`.
- **Additional Accessible Pages:** `/organizer` (Organizer Studio), `/organizer/events/[eventId]` (Attendees & QR Check-In).
- **Capabilities:** All Member capabilities PLUS create events (forced to `draft` or `pending` on backend — **cannot directly publish**), edit/submit/cancel own events, delete own events when `bookedCount === 0`, view attendee roster (`fullName`, `email`, `city`, `bookedAt`, `checkedIn`, `checkedInAt`), run camera (`BarcodeDetector`) or manual 16-char QR check-in, and report attendees.
- **Restrictions:** Cannot manage another organizer's event (`403` on backend), cannot self-publish events (backend `Event` pre-save hook throws `403` unless `adminApprovedPublish`), cannot access `/admin*`.
- **Visible Header Navigation:** Replaces `Host Events` with `Organizer` (`/organizer`).

### 4.4 Admin (`role: 'admin'`)
- **Accessible Pages:** All Member & Organizer pages PLUS all 9 Admin Console routes under `/admin/*` wrapped in `AdminRoute` + `AdminSidebar`: `/admin`, `/admin/users`, `/admin/organizers`, `/admin/applications`, `/admin/events`, `/admin/bookings`, `/admin/reports`, `/admin/logs`, `/admin/settings`.
- **Capabilities:** View dashboard KPIs & activity summary, suspend/reactivate users & organizers, promote/demote `user` ↔ `organizer` (cannot demote self or other admins), approve/reject organizer applications (atomic user promotion + notification + audit log), approve/reject/take-down events, inspect bookings & force-cancel with capacity release, triage moderation reports (`under_review`/`resolved`/`dismissed`), search filterable moderation audit logs, edit own admin profile & change password.
- **Visible Header Navigation:** Shows `Organizer` (`/organizer`) and `Admin` (`/admin`) alongside member nav; login redirects admins by default to `/admin`.

---

## 5. High-Level Architecture Diagram

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ FRONTEND (Next.js 14 App Router - Port 3000)                            │
│  AuthContext (localStorage JWT + /auth/me)                              │
│  Axios Client (api.js -> NEXT_PUBLIC_API_URL, Bearer header + cookies)  │
│  Socket.io Client (socket.service.js -> websocket/polling)              │
├──────────────────────────────┬──────────────────────────────────────────┤
│ Public Routes (5)            │ Protected Member Routes (8)              │
│  / , /login , /register      │  /dashboard , /profile , /matches        │
│  /events , /events/[eventId] │  /chat , /notifications , /become-org    │
│                              │  /events/[eventId]/mixer                 │
├──────────────────────────────┴──────────────────────────────────────────┤
│ Organizer Studio (2)         │ Admin Console (9 w/ AdminSidebar)        │
│  /organizer                  │  /admin, /users, /organizers, /apps,     │
│  /organizer/events/[eventId] │  /events, /bookings, /reports, /logs,    │
│                              │  /settings                               │
└──────────────────────────────┬──────────────────────────────────────────┘
                               │ REST (/api/*) + Socket.io
┌──────────────────────────────▼──────────────────────────────────────────┐
│ BACKEND (Express + Socket.io - Port 5000)                               │
│  Middlewares: Helmet, CORS, CookieParser, Sanitizer (depth<=10),        │
│               RateLimiters, Zod Validators, Auth JWT + Roles, Multer/Up │
│  11 Route Modules: /auth, /users, /events, /bookings, /payments*,       │
│                    /admin, /mixer, /reports, /organizer-applications,   │
│                    /notifications, /conversations + /health, /ready       │
│  MongoDB Models (13): User, Event, Booking, PaymentTransaction,         │
│                       MixerTag, Match, Conversation, Message, Block,    │
│                       Report, OrganizerApplication, Notification,       │
│                       ModerationLog                                     │
└─────────────────────────────────────────────────────────────────────────┘
```
*(Note: `*` `/api/payments/*` and Phase 3 auth endpoints `/forgot-password`, `/reset-password`, `/verify-email`, `/resend-verification`, and `GET /api/users/:userId/public` exist on backend without dedicated frontend UI pages.)*
