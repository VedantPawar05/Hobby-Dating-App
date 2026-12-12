# 06 — Missing Designs, Unsupported Controls & Integration Gaps

Verified gap analysis comparing the 75 Stitch HTML files + `vibemeet_master_design_system.md` against the existing `frontend/` and `backend/` codebases.

---

## 1. Existing Implemented Features MISSING from the Stitch Export

These features **already work in code** (`frontend/` + `backend/`) and must be preserved or designed consistently using VibeMeet tokens during integration:

1. **Account Security (Deactivate Account & Permanent Delete Account):**
   - Existing `AccountSafetyModal.js` on `/profile` (`POST /api/users/deactivate`, `POST /api/users/delete-account` requiring password + exact `"DELETE"` typing) has **0 matching screens** in Stitch.
2. **Admin Change Password Form (`PATCH /api/auth/password`):**
   - Existing `/admin/settings` includes a live `Change Password` form; Stitch's `admin_settings` omitted it.
3. **Admin Booking Force-Cancellation Action:**
   - Existing `/admin/bookings` includes a `Cancel` action button + `ConfirmDialog` releasing `Event.bookedCount` atomically (`PATCH /api/admin/bookings/:id/cancel`); Stitch's `admin_booking_management` only shows a read-only table + details pane.
4. **Organizer Event Submission / Cancellation & `Delete` Rules + Attendee `Report`:**
   - Existing `/organizer` lets organizers `Submit` (`draft`/`rejected` → `pending`) via `ConfirmDialog`; `/organizer/events/[eventId]` has `Report` button per attendee row; Stitch omits attendee-row `Report` buttons.
5. **Navbar Interactive Notification Dropdown (`NotificationBell.js`):**
   - Stitch links the header bell icon straight to `/notifications` instead of showing the existing 5-item quick dropdown + `Mark all read` popover.
6. **Dashboard `My Submitted Reports` Section (`dashboard/page.js`):**
   - Displays user's submitted safety reports (`open`, `under_review`, `resolved`, `dismissed`), absent from Stitch `my_hub_*` and `my_bookings_*`.
7. **Live Typing Indicator in Chat (`chat/page.js`):**
   - Existing `/chat` renders animated `{Name} is typing...` dots via Socket.io `user_typing` / `user_stop_typing`; Stitch `chat_desktop` & `chat_conversation_mobile` omit typing-indicator UI.
8. **`Activity Type` Filter Input (`EventFilters.js`):**
   - Existing `/events` filters by `activityType` alongside `city`/`category`/`date`/`priceType`; Stitch `explore_events_desktop` lacks the `Activity Type` text field.
9. **Component Sticker-Sheet Files Referenced by `vibemeet_master_design_system.md`:**
   - Master doc lines 290–298 reference `@components/alert.html`, `badge.html`, `button.html`, `card.html`, `input-field.html`, `modal.html`, `navigation.html`, `skeleton.html`, `typography.html`, **none of which exist** in the exported folder.
10. **Multi-Filter Admin Audit Logs & Admin Organizers Suspension Controls:**
    - Existing `/admin/logs` supports `Target Type`, `Admin`, `Start Date`, and `End Date` filters (Stitch only shows `Search` + `Action` select). Existing `/admin/organizers` shows event counts + `Suspend`/`Reactivate` buttons (Stitch shows `Application`/`View Profile` only).

---

## 2. Stitch Screens / Controls MISSING Backend or Frontend Support

| Item in Stitch Export | Current Codebase Status | Action Required |
|---|---|---|
| **`post_meetup_feedback_desktop` & `_mobile` (`Post-Meetup Feedback`)** | **COMPLETELY UNBUILT** (no backend model/route/service; Stitch itself marks it `"Pending Backend Integration"`). | **Defer** UI integration until a backend Feedback API is designed and built. |
| **`admin_settings`: Two-Factor Authentication & Session Timeout (`30m`/`60m`)** | **UNSUPPORTED MOCK UI** (no 2FA or configurable session timeout exists in backend auth/JWT). | **Do NOT wire fake controls** into `/admin/settings`; keep real `ProfileForm` + `Change Password`. |
| **`forgot_password_*` & `reset_password_*`** | **BACKEND READY / NEXT.JS MISSING.** Endpoints `POST /api/auth/forgot-password` and `/reset-password` exist; pages & `auth.service.js` helpers do not. | Safe & recommended to build in **Batch 2**. |
| **`safety_guidelines_*`** | **NO EXISTING ROUTE** (static informational page + Customer Support placeholders). | Optional public `/safety` page in **Batch 3**, after removing `[Official Support Email Placeholder]` & `[Support Helpline Placeholder]`. |
| **Backend Features Unused in Both Existing UI & Stitch:** | • Dummy Payment flow (`/api/payments/*` & `BookingService` paid `pending_payment` checkout)<br>• Email Verification UI (`/api/auth/verify-email`, `/resend-verification`)<br>• Public Profile view (`GET /api/users/:id/public`)<br>• In-App `Block User` button on Chat/Matches/Mixer (`POST /api/users/block`)<br>• Message-level reporting (`targetType: 'message'`) | Documented as follow-up work; do not fabricate UI controls beyond current scope unless approved. |

---

## 3. Data, Enum & Contract Mismatches Between Stitch HTML and Backend Validators

1. **`create_event_*` / `edit_event_*` Category Dropdown Mismatch (HIGH):**
   - **Stitch HTML:** `['Running', 'Hiking', 'Cooking', 'Climbing', 'Padel & Racket', 'Arts & Crafts', 'Board Games', 'Photography', 'Book Club', 'Wellness']`.
   - **Backend (`EVENT_CATEGORIES`):** `['Running', 'Hiking', 'Badminton', 'Football', 'Cricket', 'Cycling', 'Padel', 'Climbing', 'Cooking', 'Other']`.
   - **Resolution:** Always populate `<select name="category">` and `/events` + `/become-organizer` category chips from `frontend/src/constants/categories.js` (`EVENT_CATEGORIES`) so submissions never fail Zod validation (`400`).
2. **Existing `EventFormModal.js` Allows Forbidden `'published'` Status:**
   - Stitch correctly removed `'Published'` from organizer Create/Edit forms (`Save as Draft` + `Submit for Approval` only). Make sure existing `EventFormModal.js` drops `<option value="published">` during Batch 6.
3. **Ticket / Check-In Code Format:**
   - Stitch uses stylized codes like `VM-9482-JK` or `VM-7721-DM` in several tables and `VM-9F4A-82C1-7B0E` on `qr_ticket_desktop`; real backend generates 16-character uppercase hex (`crypto.randomBytes(8).toString('hex').toUpperCase()`). UI labels/placeholders should accept/show the 16-char code cleanly.
4. **Currency Formatting:**
   - Existing `formatPrice()` formats `$XX.XX` (`USD`), while backend `DEFAULT_PAYMENT_CURRENCY` in `payment.constants.js` is `'INR'`. Keep existing `formatPrice()` behavior until Dummy Payment frontend integration is scoped.

---

## 4. Export Hygiene & Responsive Consistency Notes

- **Strip Preview State Switchers:** Remove developer preview toggle bars present in 9 Stitch HTML files (`Loaded/Loading/Empty/Error`, `Default/Error/Loading`, `Open to Book/Spot Confirmed/Sold Out/Ended`, `Valid/Checked In/Cancelled`, `Success/Invalid/Already Used/Wrong Event/Cancelled`, `Active/Expired/Not Eligible/No Attendees`, `Application Form/Pending/Approved/Rejected`, `Toggle Empty`).
- **Strip Static Links & Placeholders:** Replace all `../.../FileName.html` relative links with Next.js `<Link href="...">`; remove `"illustrative only"`, `[Official Support Email Placeholder]`, `[Support Helpline Placeholder]`, and remaining legacy `"Ricoz"` text.
- **Unify Mobile Navigation:** Only `explore_events_mobile` and `event_details_mobile` include a `fixed bottom-0` tab bar, whereas all other mobile screens use top headers/drawers or back links. Standardize on the existing top `Navbar` + mobile drawer (plus sticky booking CTA on `event_details_mobile`) so mobile chrome stays uniform across all routes.
- **External Stitch Images:** `7` image occurrences resolve to `6` external `https://lh3.googleusercontent.com/aida/...` URLs; cache/host local marketing assets under `frontend/public/images/` if used in `/` or fallback cards.
