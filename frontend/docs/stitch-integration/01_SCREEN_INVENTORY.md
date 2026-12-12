# 01 — Complete Google Stitch Export Inventory (All 75 HTML Screens + Master Design System)

- **Actual Export Path on Disk:** `frontend/src/stitch_vibemeet_design_system/stitch_vibemeet_design_system/` *(Note: Prompt referenced `frontend/stitch-export/`; verified directory on disk is `frontend/src/stitch_vibemeet_design_system/`).*
- **Total Files:** `76` files (`75` HTML screens `.html` + `1` [vibemeet_master_design_system.md](file:///c:/Users/vedant/OneDrive/Desktop/Hobby%20Dating%20App/frontend/src/stitch_vibemeet_design_system/stitch_vibemeet_design_system/vibemeet_master_design_system.md)).
- **Shared Runtime Deps in HTML:** Google Fonts (`Mulish` 700/800, `Instrument Sans` 400/500/600/700, `Source Code Pro` 500/600/700), Tailwind CDN (`cdn.tailwindcss.com?plugins=forms,container-queries`) with custom inline `tailwind.config`, Lucide CDN (`unpkg.com/lucide@latest`, `50` unique `data-lucide` icon names across 74 screens).

---

## 1. Public & Auth Screens (16 Screens)

| # | Folder / File (`.../code.html`) | Viewport / Role | Title & Core Purpose | Key Inputs, Buttons & Interactive States |
|---|---|---|---|---|
| 1 | `homepage_desktop` | Desktop / Public | `VibeMeet — Meet Real People Through the Things You Love` | Hero (`Explore Events`, `Join Free`, 3 lifestyle photos), `Why VibeMeet` (3 cards), `How It Works` (3 steps), `Upcoming Events`, Footer (`Customer Support` placeholders) |
| 2 | `homepage_mobile` | Mobile / Public | `VibeMeet Mobile — Home` | Compact top bar (`Join Free`, hamburger menu), stacked hero, 3 highlights, How It Works, mobile Upcoming Event cards |
| 3 | `login_desktop` | Desktop / Public | `Sign In — VibeMeet` | State preview toggles (`Default`, `Error State`, `Loading`), Email & Password, `Show password`, `Sign In`, links `Forgot Password?`, `Create Account`, `Safety Guidelines` |
| 4 | `login_mobile` | Mobile / Public | `Sign In — VibeMeet Mobile` | Compact mobile login card, `Show password`, `Sign In`, `Forgot Password?`, `Create Account`, `Safety Guidelines` |
| 5 | `forgot_password_desktop` | Desktop / Public | `Forgot Password — VibeMeet` | `Back to Sign In`, Email input, `Send Reset Link`, success & invalid-email alert states, link `Preview Reset Password Screen →` |
| 6 | `forgot_password_mobile` | Mobile / Public | `Forgot Password — VibeMeet Mobile` | `Back to Sign In`, Email input, `Send Reset Link` |
| 7 | `reset_password_desktop` | Desktop / Public | `Reset Password — VibeMeet` | `New Password`, `Confirm New Password`, `Update Password`, inline success & complexity-mismatch banners |
| 8 | `reset_password_mobile` | Mobile / Public | `Reset Password — VibeMeet Mobile` | Mobile `New Password`, `Confirm Password`, `Update Password` |
| 9 | `registration_desktop` | Desktop / Public | `Create Account — VibeMeet` | Full Name, City, Email, Password (`Show password`), DOB, Gender select (`Male`, `Female`, `Other`, `Prefer not to say`), single-select `Friendship`/`Dating`/`Both`, hobby chips (`renderHobbies`), Bio textarea, `Upload Photo`/`Remove`, `Create My Account` |
| 10 | `registration_mobile` | Mobile / Public | `Create Account — VibeMeet Mobile` | Single-column mobile registration form with `Upload Photo` & `Create My Account` |
| 11 | `registration_edge_states_mobile` | Mobile / Edge Ref | `Registration Edge States — VibeMeet Mobile` | Compendium of inline field errors (`Full Name *`, `Email Address *`, `Weak Password`), `18+ Age Requirement` blocker (`Return to Homepage`), `Photo Upload Failed` (`Retry Upload`, `Skip for Now`) |
| 12 | `explore_events_desktop` | Desktop / Public | `Explore Events — VibeMeet` | State preview toggles (`Loaded`, `Loading`, `Empty`, `Error`), Search, City, `From Date`, `To Date`, Price & Sort `<select>`, category chips (`All`, `Running`, `Hiking`, `Climbing`, `Padel`, `Cooking`, `Cycling`, `Badminton`), 6 event cards, Empty & Error (`Try Again`) views |
| 13 | `explore_events_mobile` | Mobile / Public | `Explore Events — VibeMeet Mobile` | Search + Filters sheet trigger, mobile event cards, **fixed bottom navigation bar** |
| 14 | `event_details_desktop` | Desktop / Public+Auth | `Event Details — VibeMeet` | State preview toggles (`Open to Book`, `Spot Confirmed`, `Sold Out`, `Ended`), hero cover, Date/Location/Availability cards, description, conditional CTAs (`Book My Spot`, `View QR Ticket`, `Cancel Booking`, `Capacity Full`, `Activity Has Ended`), host card w/ `Report Event` & `Report Host` |
| 15 | `event_details_mobile` | Mobile / Public+Auth | `Event Details — VibeMeet Mobile` | Stacked hero + details, `Report` trigger, sticky **fixed bottom CTA bar** (`Book My Spot`) |
| 16 | `safety_guidelines_desktop` & `safety_guidelines_mobile` | Desktop & Mobile / Public | `Community Safety Guidelines` | 5 sections (`QR-Verified Attendance`, `Private One-Way Tagging`, `Reporting & Blocking`, `Public Venues & 18+ Community`, `Customer Support`) — counted as **#74** & **#75** in file list |

*(Note: Total public/auth HTML files = `17` counting both `safety_guidelines_desktop` and `safety_guidelines_mobile`.)*

---

## 2. Member Hub, Bookings, QR Passes & Edge States (8 Screens)

| # | Folder / File | Viewport / Role | Title & Core Purpose | Key Inputs, Buttons & States |
|---|---|---|---|---|
| 17 | `my_hub_member_dashboard_desktop` | Desktop / Member | `My Hub — VibeMeet` | State preview toggles (`Loaded`, `Loading`, `Empty`, `Error`), Greeting `Welcome, Maya!`, profile completion widget, Upcoming Booked Events cards, Bell `3`, `Try Again` |
| 18 | `my_hub_member_dashboard_mobile` | Mobile / Member | `My Hub — VibeMeet Mobile` | Header w/ `Notifications (3)` & `ML` avatar, horizontal quick links (`QR Ticket`, `Alerts (3)`), Upcoming Booked card (`QR Ticket`, `Details`), `Explore Events` |
| 19 | `my_bookings_desktop` | Desktop / Member | `My Bookings — VibeMeet` | Tabs (`Upcoming (2)`, `Past (1)`, `Cancelled (1)`), booking rows w/ `Confirmed`/`Checked In`/`Attended`/`Cancelled`, `QR Ticket`, `View Details`, `Cancel Booking` |
| 20 | `my_bookings_mobile` | Mobile / Member | `My Bookings — VibeMeet Mobile` | Compact mobile booking cards w/ `QR Ticket` & `Details` links |
| 21 | `qr_ticket_desktop` | Desktop / Member | `QR Ticket — VibeMeet` | State preview toggles (`Valid`, `Checked In`, `Cancelled`), scannable QR block, `Source Code Pro` manual code (`VM-9F4A-82C1-7B0E`), arrival instructions |
| 22 | `qr_ticket_mobile` | Mobile / Member | `QR Ticket — VibeMeet Mobile` | Mobile pass card with QR code, manual check-in code, `Back to Bookings` |
| 23 | `events_booking_edge_states_mobile` | Mobile / Edge Ref | `Events & Booking Edge States — VibeMeet Mobile` | Reference cards for Event States (`Loading`, `Empty / Clear Filters`, `Error / Retry`, `Fully Booked / Find Similar`, `Event Ended / Open Mixer`) and Booking States (`Pending Confirmation`, `Confirmed / QR Ticket`, `Booking Failed / Retry`) |

---

## 3. Social Discovery: 24h Mixer, Mutual Matches & Private Chat (10 Screens)

| # | Folder / File | Viewport / Role | Title & Core Purpose | Key Inputs, Buttons & States |
|---|---|---|---|---|
| 24 | `post_event_mixer_desktop` | Desktop / Checked-In | `24-Hour Post-Event Mixer — VibeMeet` | State toggles (`Active Mixer`, `Expired`, `Not Eligible`, `No Attendees`), `Window Closes In: 18:42:15` countdown, attendee cards (`Privately Tag`, `Already Tagged`), expired/ineligible/empty fallback panels |
| 25 | `post_event_mixer_mobile` | Mobile / Checked-In | `24-Hour Post-Event Mixer — VibeMeet Mobile` | State toggles (`Active`, `Expired`, `No QR`, `Empty`), mobile countdown, stacked attendee cards (`Privately Tag` linking to reveal / `Already Tagged`), fallback states |
| 26 | `mutual_match_reveal_desktop` | Desktop / Checked-In | `It's a Mutual Match! — VibeMeet` | Centered reveal modal/card (`Maya & Jordan Kim`), matched event context, CTAs `Start Chatting` & `View Matches` |
| 27 | `mutual_match_reveal_mobile` | Mobile / Checked-In | `It's a Mutual Match! — VibeMeet Mobile` | Mobile modal/screen (`Maya & Jordan Kim`), `Start Chatting` & `View Matches` |
| 28 | `matches_desktop` | Desktop / Member | `Your Mutual Matches` | `Toggle Empty` preview button, 2-col match cards (`Jordan Kim`, `Elena Rostova`), event link, `Chat` CTA, empty state (`Explore Activities`) |
| 29 | `matches_mobile` | Mobile / Member | `Mutual Matches — VibeMeet Mobile` | `Toggle Empty`, mobile match cards w/ event link & `Chat` CTA, empty state (`Explore Upcoming Events`) |
| 30 | `chat_desktop` | Desktop / Member | `Private Chat — VibeMeet` | 2-pane layout: left searchable thread rail (`Jordan Kim`, `Elena Rostova`), right active stream w/ `TODAY` separator, sent/received bubbles, `Write a message...` + `Send` |
| 31 | `chat_list_mobile` | Mobile / Member | `Messages — VibeMeet Mobile` | Searchable mobile conversation list tapping through to thread |
| 32 | `chat_conversation_mobile` | Mobile / Member | `Chat with Jordan Kim — VibeMeet Mobile` | Mobile thread header w/ back arrow, `Connected` pill, message stream, `Message Jordan...` + `Send message` |
| 33 | `mixer_match_chat_edge_states_mobile` | Mobile / Edge Ref | `Mixer, Match & Chat Edge States` | Reference cards for Mixer (`Not Started`, `Active`, `Expired`, `Ineligible`, `No Attendees`), Matching (`No Matches`, `Mutual Match`, `Existing Match`), Chat (`No Conversations`, `Socket Disconnected` -> `Reconnect`, `Blocked User`) |

---

## 4. Notifications, Profile, Privacy, Blocking, Reporting & Feedback (15 Screens)

| # | Folder / File | Viewport / Role | Title & Core Purpose | Key Inputs, Buttons & States |
|---|---|---|---|---|
| 34 | `notifications_desktop` | Desktop / Member | `Notifications — VibeMeet` | `Mark all as read`, `Toggle Empty`, unread/read alert rows (`Mark as read`), `You're all caught up` empty state |
| 35 | `notifications_mobile` | Mobile / Member | `Notifications — VibeMeet Mobile` | `Mark all read`, stacked notification list |
| 36 | `profile_desktop` | Desktop / Member | `My Profile — VibeMeet` | Sub-nav (`Profile`, `Edit Profile`, `Privacy Settings`, `Blocked Users`), `Profile Completion: 85%`, bio, interests, visibility pill, `Edit Profile` CTA |
| 37 | `profile_mobile` | Mobile / Member | `Profile — VibeMeet Mobile` | Mobile profile overview w/ bottom/top sub-nav tabs (`Profile`, `Edit Profile`, `Privacy`, `Blocked`) |
| 38 | `edit_profile_desktop` | Desktop / Member | `Edit Profile — VibeMeet` | File photo input (`Change Photo`, `Remove`), Full Name, City, DOB, Gender `<select>`, `Friendship`/`Dating`/`Both` pills, interest chips, Bio, `Save Changes` |
| 39 | `edit_profile_mobile` | Mobile / Member | `Edit Profile — VibeMeet Mobile` | Mobile edit profile inputs (`Change Photo`, `Remove`, `Save Changes`) |
| 40 | `privacy_settings_desktop` | Desktop / Member | `Privacy Settings — VibeMeet` | Visibility cards (`Public`, `Members Only`, `Matches Only`), 3 checkboxes/toggles (`Show City`, `Show Interests`, `Allow Discovery`), `Save Settings` |
| 41 | `privacy_settings_mobile` | Mobile / Member | `Privacy Settings — VibeMeet Mobile` | Mobile visibility selector + 3 switches + `Save Settings` |
| 42 | `blocked_users_desktop` | Desktop / Member | `Blocked Users — VibeMeet` | `Toggle Empty State`, blocked user list w/ `Unblock` button, `No blocked users` empty state |
| 43 | `blocked_users_mobile` | Mobile / Member | `Blocked Users — VibeMeet Mobile` | Mobile blocked accounts cards w/ `Unblock` button |
| 44 | `report_user_event_desktop` | Desktop / Member | `Report User or Event — VibeMeet` | Target `<select>`, Reason `<select>`, Details `<textarea>`, `Submit Report`, success confirmation (`Return to My Hub`) |
| 45 | `report_user_event_mobile` | Mobile / Member | `Report — VibeMeet Mobile` | Mobile report form + `Submit Report` |
| 46 | `post_meetup_feedback_desktop` | Desktop / Edge+New | `Post-Meetup Feedback — VibeMeet` | Explicitly tagged `Pending Backend Integration`; state toggles (`Ready`, `Success`, `Already Submitted`, `Ineligible`), 5-star picker, optional textarea, `Submit Feedback` |
| 47 | `post_meetup_feedback_mobile` | Mobile / Edge+New | `Post-Meetup Feedback — VibeMeet Mobile` | Mobile 1–5 star rating card (`Pending Integration`) w/ 4 state previews |
| 48 | `notifications_feedback_edge_states_mobile` | Mobile / Edge Ref | `Notifications & Feedback Edge States` | Notification states (`Unread`, `Read`, `All Caught Up`) & Feedback states (`Eligible`, `Submitting`, `Submitted`, `Already Submitted`, `Ineligible`) |

---

## 5. Organizer Application, Studio, Events & QR Check-In (15 Screens)

| # | Folder / File | Viewport / Role | Title & Core Purpose | Key Inputs, Buttons & States |
|---|---|---|---|---|
| 49 | `organizer_application_desktop` | Desktop / Member | `Organizer Application — VibeMeet Studio` | State switcher (`Application Form`, `Pending`, `Approved`, `Rejected`), club name, city, email, phone, URL, category pills (`Running`, `Hiking`, `Cooking`, `Climbing`, `Board Games`), experience & reason textareas, `Submit Application`, `Update & Reapply` |
| 50 | `organizer_application_mobile` | Mobile / Member | `Organizer Application — VibeMeet Mobile` | State switcher (`Form`, `Pending`, `Approved`, `Rejected`), mobile organizer application fields |
| 51 | `organizer_dashboard_desktop` | Desktop / Organizer | `Organizer Dashboard — VibeMeet Studio` | Left Organizer sidebar (`Dashboard`, `Event Management`, `Create Event`, `Attendees`, `QR Check-In`, `Switch to Member Hub`), 4 KPI cards, Quick Actions banner, Recent Events |
| 52 | `organizer_dashboard_mobile` | Mobile / Organizer | `Organizer Studio — VibeMeet Mobile` | Slide-over organizer drawer (`Open/Close organizer menu`), KPI summary, quick buttons (`Create New Event`, `QR Check-In`, `Manage Events`), recent event cards |
| 53 | `event_management_desktop` | Desktop / Organizer | `Event Management — VibeMeet Studio` | Organizer sidebar, Search, status filter tabs (`All (4)`, `Published`, `Pending`, `Draft`, `Cancelled`), event cards w/ `View`, `Attendees`, `Cancel`, `Delete` |
| 54 | `event_management_mobile` | Mobile / Organizer | `My Events — VibeMeet Mobile` | `+ New` link, search, filter pills, mobile event cards w/ `View`, `Edit`, `Edit & Submit`, `Cancel`, `Delete` |
| 55 | `create_event_desktop` | Desktop / Organizer | `Create Event — VibeMeet Studio` | Admin moderation warning, Title, Category `<select>`, Activity Type, Description, City, Meeting Address, Start/End `datetime-local`, Capacity, Price, Cover Image URL, `Save as Draft`, `Submit for Approval` |
| 56 | `create_event_mobile` | Mobile / Organizer | `Create Event — VibeMeet Mobile` | Single-column create form w/ `Submit for Approval` & `Save as Draft` |
| 57 | `edit_event_desktop` | Desktop / Organizer | `Edit Event — VibeMeet Studio` | Pre-filled event fields + `Save Changes`, `Submit for Approval` |
| 58 | `edit_event_mobile` | Mobile / Organizer | `Edit Event — VibeMeet Mobile` | Mobile edit event form w/ `Submit for Approval` & `Save Changes` |
| 59 | `attendee_management_desktop` | Desktop / Organizer | `Attendee Management — VibeMeet Studio` | Search attendee name/ticket code, event roster rows w/ check-in status, link `Open QR Check-In` |
| 60 | `attendee_management_mobile` | Mobile / Organizer | `Attendees — VibeMeet Mobile` | Search attendee/code, attendee cards (`Jordan Kim`, `Devon Morales`, `Alex Rivera`), `Scan QR` link |
| 61 | `qr_check_in_desktop` | Desktop / Organizer | `QR Check-In — VibeMeet Studio` | State preview toggles (`Success`, `Invalid`, `Already Used`, `Wrong Event`, `Cancelled`), camera viewfinder placeholder, manual code input (`VM-7721-DM`), `Verify` button, 5 scan result alerts |
| 62 | `qr_check_in_mobile` | Mobile / Organizer | `QR Check-In — VibeMeet Mobile` | Mobile scanner state preview toggles (`OK`, `Invalid`, `Used`, `Wrong`, `Cancel`), manual code input + `Verify` |
| 63 | `qr_organizer_edge_states_mobile` | Mobile / Edge Ref | `QR & Organizer Edge States` | Ticket/Check-In states (`Valid QR`, `Invalid Code`, `Already Checked In`, `Cancelled Booking`) + Organizer lifecycle (`Application Pending/Approved/Rejected`, Event `Pending/Rejected/Cancelled`) |

---

## 6. Admin Console Screens (11 Screens)

| # | Folder / File | Viewport / Role | Title & Core Purpose | Key Inputs, Buttons & States |
|---|---|---|---|---|
| 64 | `admin_dashboard` | Desktop / Admin | `Admin Dashboard — VibeMeet Console` | Left Admin sidebar (`Collapse sidebar`), KPI grid (`Total Users`, `Organizers`, `Pending Applications`, `Pending Events`, `Open Reports`, etc.), `Recent Admin Activity` feed |
| 65 | `admin_dashboard_mobile` | Mobile / Admin | `Admin Console — VibeMeet Mobile` | Mobile slide-over admin menu + `Moderation Queues` quick cards (`Organizer Applications (5)`, `Event Moderation (8)`, `Open Safety Reports (3)`) |
| 66 | `admin_user_management` | Desktop / Admin | `User Management — VibeMeet Admin` | State toggles (`Loaded`, `Loading`, `Empty`), Search, Role & Status `<select>`, user table w/ inline role selector + `Suspend`/`Reactivate`, Suspend modal w/ reason textarea (`Confirm Suspend`) |
| 67 | `admin_organizer_management` | Desktop / Admin | `Organizer Management — VibeMeet Admin` | `Review Pending Applications (5)` CTA, Search input, organizer directory table (`Organization / Host`, `City`, `Approval Status`, `Events Hosted`, `Actions`: `Application`, `View Profile`) |
| 68 | `admin_organizer_applications` | Desktop / Admin | `Organizer Applications — VibeMeet Admin` | Application cards (`Pacific Padel Club`), `Approve`, `Reject with Reason`, Approve & Reject confirmation modals (`Optional welcome note` vs required rejection reason) |
| 69 | `admin_event_moderation` | Desktop / Admin | `Event Moderation — VibeMeet Admin` | Status tabs (`Pending (8)`, `Published`, `Rejected`), event cards (`Approve`, `Reject`, `Take Down`), Approve & Reject/Take Down modals w/ `Moderation reason...` |
| 70 | `admin_booking_management` | Desktop / Admin | `Booking Management — VibeMeet Admin` | Search (`booking code, user, or event`), Status `<select>` (`All Statuses`, `Confirmed`, `Checked In`, `Cancelled`), bookings table (`VM-9482-JK`, `Payment` column), right/bottom detail card |
| 71 | `admin_report_moderation` | Desktop / Admin | `Report Moderation — VibeMeet Admin` | Reports table/cards w/ `Review`, `Resolve`, `Dismiss` + `Update Safety Report` modal w/ resolution notes (`Save Decision`) |
| 72 | `admin_audit_logs` | Desktop / Admin | `Audit Logs — VibeMeet Admin` | Search input (`actor or action`), Action `<select>` (`All Actions`, `Event Approved`, `User Suspended`, `Report Resolved`), immutable log table |
| 73 | `admin_settings` | Desktop / Admin | `Admin Settings — VibeMeet Admin` | `Admin Profile` (`Display Name`, `Admin Email`, `Save Profile`), `Security Settings` (`Two-Factor Authentication`, `Session Timeout` select) |
| 74–75* | `admin_management_cards_mobile` | Mobile / Admin | `Admin Management — VibeMeet Mobile` | Mobile tabbed moderation (`Users`, `Events`, `Reports`), stacked entity cards w/ `Suspend`/`Manage Role`/`Reactivate Account`, `Approve`/`Reject`, `Resolve`/`Dismiss`, shared `Confirm Moderation Action` modal |

*(\*Exact count verification across all 6 groups: Group 1 = `17` [`1..15` + `safety_guidelines_desktop` + `safety_guidelines_mobile`], Group 2 = `7` [`17..23` in table = 7], Group 3 = `10` [`24..33`], Group 4 = `15` [`34..48`], Group 5 = `15` [`49..63`], Group 6 = `11` [`admin_*` folders listed 001–011] -> **17 + 7 + 10 + 15 + 15 + 11 = 75 HTML files** — 100% accounted for.)*
