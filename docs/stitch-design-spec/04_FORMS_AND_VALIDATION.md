# 04 — Forms, Fields, Supported Enums & Validation Rules

All validation limits, field types, and backend Zod constraints documented from `backend/src/validators/*`, `backend/src/constants/*`, and `frontend/src/*`.

---

## 1. Shared Constants & Enums

| Constant | Allowed Values (Exact Strings) | Where Defined |
|---|---|---|
| User Roles | `user`, `organizer`, `admin` | `backend/src/constants/user.constants.js` |
| Gender Options | `Male`, `Female`, `Other`, `Prefer not to say` (+ `null` / empty optional) | `user.constants.js`, `categories.js` |
| Connection Preferences | `Friendship`, `Dating`, `Both` (default: `Both`) | `user.constants.js`, `categories.js` |
| Supported Interests (25) | `running`, `hiking`, `badminton`, `football`, `cricket`, `cycling`, `padel`, `climbing`, `cooking`, `coffee`, `yoga`, `tennis`, `swimming`, `photography`, `board games`, `books`, `travel`, `music`, `art`, `fitness`, `dancing`, `volunteering`, `movies`, `food`, `meditation` (max `20` selections) | `user.constants.js`, `categories.js` |
| Profile Visibility | `public` (default), `members_only`, `matches_only` | `user.validator.js`, `PrivacySettingsForm.js` |
| Event Categories (10) | `Running`, `Hiking`, `Badminton`, `Football`, `Cricket`, `Cycling`, `Padel`, `Climbing`, `Cooking`, `Other` | `event.constants.js`, `categories.js` |
| Event Statuses (6) | `draft`, `pending`, `published`, `rejected`, `cancelled`, `completed` | `event.constants.js` |
| Report Target Types (3) | `user`, `event`, `message` *(UI only sends `user`, `event`)* | `admin.constants.js` |
| Report Statuses (4) | `open`, `under_review`, `resolved`, `dismissed` | `admin.constants.js` |
| Application Statuses (3) | `pending`, `approved`, `rejected` | `organizer-application.constants.js` |

---

## 2. Authentication Forms

### 2.1 Login Form (`/login`)
- **Frontend:** `frontend/src/app/(auth)/login/page.js` → `POST /api/auth/login`
- **Backend Validator (`loginSchema`):**
  - `email`: required string, trimmed, lowercased, valid email.
  - `password`: required non-empty string (`min 1`).

### 2.2 Registration Form (`/register`)
- **Frontend:** `frontend/src/app/(auth)/register/page.js` → `POST /api/auth/register` (+ optional `POST /api/users/profile/photo`)
- **Fields & Rules (`registerSchema`):**
  - `fullName` *(required)*: text, `2–100` chars.
  - `city` *(required)*: text, `2–100` chars.
  - `email` *(required)*: valid email, unique, lowercased.
  - `password` *(required)*: `8–128` chars, regex `/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/` (1 uppercase, 1 lowercase, 1 digit).
  - `dateOfBirth` *(required)*: valid date, **must be >= 18 years old**.
  - `gender` *(optional)*: enum (`Male`, `Female`, `Other`, `Prefer not to say`, or `null`).
  - `connectionPreference` *(optional, default `'Both'`)*: `Friendship` | `Dating` | `Both`.
  - `interests` *(optional, default `[]`)*: clickable chips, deduplicated lowercase array, **max 20** from `SUPPORTED_INTERESTS`.
  - `bio` *(optional, default `''`)*: textarea, **max 500 chars**.
  - `photo` *(optional, deferred upload after registration)*: JPEG (`image/jpeg`, `image/jpg`), PNG (`image/png`), WebP (`image/webp`), **max 5 MB (`5 * 1024 * 1024` bytes)**. Multipart field name: **`photo`**.

### 2.3 Admin / Member Change Password Form (`/admin/settings`)
- **Backend (`changePasswordSchema`):** `currentPassword` (required), `newPassword` (`strongPasswordSchema`). Frontend also requires `confirmPassword === newPassword`. *(Note: Member `/profile` Account Security tab currently lacks a Change Password form.)*

---

## 3. Profile, Privacy & Account Safety Forms (`/profile`)

### 3.1 Edit Profile (`ProfileForm.js` → `PATCH /api/users/profile`)
- **Validator (`updateProfileSchema`, `.strict()`):**
  - `fullName`: optional `2–100` chars.
  - `email`: **read-only disabled input** (cannot be modified via profile update).
  - `city`: optional `2–100` chars.
  - `gender`: optional `Male` | `Female` | `Other` | `Prefer not to say` | `null`.
  - `dateOfBirth`: optional valid date, **must be >= 18 years old**.
  - `connectionPreference`: `Friendship` | `Dating` | `Both`.
  - `interests`: optional array of supported interests, **max 20**.
  - `bio`: optional string, **max 500 chars**.
  - `profilePicture`: HTTP/HTTPS URL or uploaded immediately via `POST /api/users/profile/photo` (multipart field `photo`) or cleared via `PATCH /api/users/profile` (`{ profilePicture: null }`).
- **Server-Side Protected Fields:** Rejected by `.strict()` validator (`role`, `isActive`, `isEmailVerified`, `deletedAt`, etc. cannot be modified).

### 3.2 Privacy Controls (`PrivacySettingsForm.js` → `PATCH /api/users/profile`)
- Nested `privacy` object (`.strict()`):
  - `profileVisibility`: `'public' | 'members_only' | 'matches_only'`
  - `showCity`: boolean (default `true`)
  - `showInterests`: boolean (default `true`)
  - `allowDiscovery`: boolean (default `true`)

### 3.3 Account Deactivation & Deletion (`AccountSafetyModal.js`)
- **Deactivate (`POST /api/users/deactivate`, `deactivateAccountSchema`):**
  - `password` *(required)*: min `1` char (verified against bcrypt hash).
  - `reason` *(optional)*: max `500` chars.
- **Permanent Delete (`POST /api/users/delete-account`, `deleteAccountSchema`):**
  - `password` *(required)*: min `1` char.
  - `confirmation` *(required)*: literal exact string `"DELETE"`.
  - `reason` *(optional)*: max `500` chars.

---

## 4. Event Discovery & Event Management Forms

### 4.1 Event Search & Filter Toolbar (`/events` → `GET /api/events`, `eventQuerySchema`)
- `search`: string (case-insensitive regex across `title`, `description`, `activityType`, escaped for ReDoS safety).
- `category`: one of 10 `EVENT_CATEGORIES` (or `'All'` treated as undefined).
- `city`: string.
- `activityType`: string.
- `startDate` / `endDate`: ISO date string (validated `startDate <= endDate`).
- `priceType`: `'all' | 'free' | 'paid'`.
- `sortBy`: `'startDateTime' | 'createdAt' | 'price' | 'title'`; `sortOrder`: `'asc' | 'desc'`.
- `page`: int `>= 1` (frontend uses `9`); `limit`: int `1–100` (backend default `10`).

### 4.2 Create / Edit Event Form (`EventFormModal.js` → `POST /api/events`, `PATCH /api/events/:eventId`)
- **Fields & Backend Rules (`createEventSchema` / `updateEventSchema`):**
  - `title` *(required)*: `3–120` chars.
  - `category` *(required)*: enum of 10 categories.
  - `activityType` *(optional)*: max `100` chars.
  - `description` *(required)*: `10–2000` chars (`minLength=10` in UI).
  - `location.city` *(required)*: `2–100` chars.
  - `location.address` *(required)*: `3–200` chars.
  - `startDateTime` / `endDateTime` *(required)*: valid `datetime-local` -> ISO string, **`endDateTime > startDateTime`**.
  - `capacity` *(required)*: integer `>= 1` (in edit UI `min = initialEvent.bookedCount || 1`).
  - `price` *(optional, default `0`)*: number `>= 0`.
  - `coverImage` *(optional)*: valid HTTP/HTTPS URL or empty/null.
  - **DISCREPANCY ALERT (`status`):** `EventFormModal.js` renders 3 `<option>` values: `draft`, `pending`, **`published`**. However, `createEventSchema` only permits `draft` or `pending`, `updateEventSchema` only permits `draft`, `pending`, or `cancelled`, and `Event` model pre-save hooks throw HTTP `403` if a non-admin sets `published`! Selecting `Published` in the modal always fails with a validation/403 error.

### 4.3 QR Check-In Form (`/organizer/events/[eventId]` → `POST /api/events/:eventId/check-in`)
- **Backend (`checkInSchema`):** Requires either `qrData` (`1–1000` chars) OR `checkInCode` (`4–64` chars). UI sends `{ qrData }` if input begins with `{`, otherwise `{ checkInCode }`.

---

## 5. Social, Safety & Organizer Application Forms

### 5.1 Organizer Application (`/become-organizer` → `POST /api/organizer-applications`)
- `organizationName` *(required)*: `2–120` chars.
- `hostingCity` *(required)*: `2–100` chars.
- `contactEmail` *(required)*: valid email, lowercased.
- `contactPhone` *(required)*: `7–30` chars, regex `/^[+\d\s().-]{7,30}$/`.
- `websiteOrSocial` *(optional)*: HTTP/HTTPS URL or empty.
- `hobbyCategories` *(optional)*: array of up to `10` category strings.
- `experience` *(required)*: `20–1500` chars.
- `reason` *(required)*: `20–1500` chars.

### 5.2 Private Chat Message (`/chat` → `POST /api/conversations/:id/messages`)
- `content` *(required)*: `1–2000` chars (`CHAT_LIMITS.MIN_MESSAGE_LENGTH=1`, `MAX_MESSAGE_LENGTH=2000`). Rate limited: `60/min` per user.

### 5.3 Report Modal (`ReportModal.js` → `POST /api/reports`)
- `targetType`: `event` | `user` on UI (`message` also allowed in `createReportSchema`).
- `targetId`: valid MongoDB `ObjectId`.
- `reason` *(required)*: `3–200` chars (4 quick presets per type + free text input).
- `details` *(optional)*: `0–1000` chars.

### 5.4 Admin Moderation Dialog (`ConfirmDialog.js`)
- `reason` / `resolutionNotes`: max `500` chars.
  - **Required (`3–500` chars):** Suspend user/organizer, Reject event, Cancel event, Cancel booking, Reject organizer application.
  - **Optional (`0–500` chars):** Reactivate user/organizer, Update user role, Approve event, Approve organizer application, Review report (`under_review`, `resolved`, `dismissed`).
