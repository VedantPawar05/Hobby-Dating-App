---
name: "VibeMeet Master Design System"
description: "Activity-first social discovery & dating design system built on warm off-white surfaces, deep emerald trust, and crisp community-driven clarity."
---

## Overview

**VibeMeet** is an activity-first social discovery and dating platform where people discover real-world hobbies, book spots, verify attendance via QR code, join a 24-hour post-event mixer, and build mutual matches into private real-time conversations.

The visual language is **Modern Editorial Community** — grounded, welcoming, energetic, authentic, safe, and premium. It pairs a warm off-white canvas (`#F7F8F4`) with crisp white elevated cards, sage secondary wells (`#ECF3ED`), and grounded emerald (`#059669` / `#064E3B`) accents, reserving warm amber (`#F2B66D`) for scarcity and 24-hour mixer timers and coral (`#F47778`) for mutual match reveals and safety signals.

### Logo & Wordmark Treatment

- **Brand Mark:** A `36px × 36px` (or `40px × 40px` in auth headers) rounded-md (`12px`) container in `emerald-primary` (`#059669`) with a subtle `deep-emerald` (`#064E3B`) inner border/accent, housing a crisp white geometric `"V"` + location-pin/spark emblem (`2px` stroke).
- **Wordmark:** `VIBEMEET` set in **Mulish** Extrabold (`800`), tight tracking (`-0.025em`), `charcoal-text` (`#17231F`), paired on marketing and auth headers with the micro-tagline `Show Up. Connect Real.` in `muted-text` (`#66736C`).
- **Clearspace & Usage:** Maintain at least `8px` (`gutter-sm`) between the mark and wordmark, and `16px` (`gutter-md`) around the lockup in navigation bars. Never apply heavy drop shadows, neon glows, or multi-stop gradients to the logo.

### Design Guardrails (Do's & Don'ts)

- **Do:** Prioritize scannability, clear hierarchy, 1px crisp borders, and high-contrast text on `#F7F8F4` and `#FFFFFF`.
- **Do:** Keep all 23+ routes (Public, Member, Organizer, Admin) looking like one connected application using the same radius, border, typography, and button tokens.
- **Don't:** Use generic dating-app swipe decks, dark moody club aesthetics, excessive gradients, or glassmorphic frosted overlays.
- **Don't:** Invent unbuilt features (no video calls, story feeds, or public follower counts).

## Colors

The palette preserves VibeMeet's exact brand hexes while deriving WCAG AA-compliant tonal spreads for borders, subtle fills, hover states, and accessible text pairings.

- **Warm Off-White (`warm-off-white: #F7F8F4`):** Global application canvas, providing warmth without sterile clinical glare.
- **Emerald Primary (`emerald-primary: #059669`) & Deep Emerald (`deep-emerald: #064E3B`):** Core brand identity, active navigation indicators, primary interactive fills, and self chat bubbles. For white text (`#FFFFFF`) on interactive buttons and badges, `primary` uses `#006C4A` / `#064E3B` to guarantee >= 4.5:1 WCAG AA contrast, while `#059669` anchors brand marks, borders, active rings, and large UI accents.
- **Sage Secondary (`sage-secondary: #ECF3ED`):** Soft surface tint for secondary chips, selected filter wells, and calm informational containers.
- **Charcoal Text (`charcoal-text: #17231F`) & Muted Text (`muted-text: #66736C`):** High-legibility ink hierarchy.
- **Warm Amber Accent (`warm-amber: #F2B66D`):** Scarcity indicators ("2 spots left"), pending review states, profile completion nudges, and 24-hour mixer countdowns (paired with `#472A00` text for AA contrast).
- **Coral Match Accent (`coral-match: #F47778`):** Reserved exclusively for mutual-match reveal moments, unread notification dots, and safety/report signals (paired with `#640915` text on light coral containers).

```yaml
colors:
  warm-off-white: "#F7F8F4"
  emerald-primary: "#059669"
  deep-emerald: "#064E3B"
  sage-secondary: "#ECF3ED"
  charcoal-text: "#17231F"
  muted-text: "#66736C"
  warm-amber: "#F2B66D"
  coral-match: "#F47778"

  primary-10: "#002114"
  primary-20: "#003825"
  primary-30: "#005137"
  primary-40: "#006C4A"
  primary-90: "#85F8C4"
  primary-95: "#BEFFDC"
  primary-99: "#F4FFF6"

  secondary-90: "#DDE4DE"
  secondary-95: "#EBF2EC"

  tertiary-10: "#2B1700"
  tertiary-20: "#472A00"
  tertiary-40: "#825514"
  tertiary-90: "#FFDDB8"
  tertiary-95: "#FFEEDE"

  coral-20: "#640915"
  coral-30: "#842329"
  coral-90: "#FFDAD8"
  coral-95: "#FFEDEB"

  neutral-30: "#3D4945"
  neutral-50: "#6D7A75"
  neutral-80: "#BCCAC3"
  neutral-90: "#D8E6DF"
  neutral-95: "#E6F4ED"

  error-30: "#93000A"
  error-40: "#BA1A1A"
  error-90: "#FFDAD6"
  error-95: "#FFEDEA"

  light:
    primary: "#006C4A"
    on-primary: "#FFFFFF"
    primary-container: "#ECF3ED"
    on-primary-container: "#064E3B"
    secondary: "#064E3B"
    on-secondary: "#FFFFFF"
    secondary-container: "#ECF3ED"
    on-secondary-container: "#17231F"
    tertiary: "#825514"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFEEDE"
    on-tertiary-container: "#472A00"
    surface: "#F7F8F4"
    surface-container: "#FFFFFF"
    surface-variant: "#ECF3ED"
    on-surface: "#17231F"
    on-surface-variant: "#65716B"
    outline: "#88928D"
    outline-variant: "#D8E6DF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFEDEA"
    on-error-container: "#690005"
```

## Typography

VibeMeet pairs **Mulish** (geometric display/headline clarity with warm, approachable terminals) with **Instrument Sans** (crisp Neo-Grotesque body workhorse) and **Source Code Pro** (tabular monospace for 16-character QR check-in codes, 24-hour mixer countdowns, and `"DELETE"` safety confirmations).

Icons: Lucide

```yaml
typography:
  display-lg:
    fontFamily: "Mulish"
    fontSize: 48px
    fontWeight: 800
    lineHeight: 54px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Mulish"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Mulish"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Mulish"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Mulish"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.5px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.5px
```

## Layout & Spacing

VibeMeet uses a **Fluid-to-Max-Width Responsive Grid** anchored on a strict **8px base spacing unit** (with a `4px` half-step for micro-alignments).

### Breakpoint & Container Specifications

- **Mobile (`390px` / `< 640px`):** Single-column fluid stack (`16px` horizontal page padding), `56px–64px` sticky top navbar with compact drawer/menu, full-width cards and stacked action bars, horizontal pill strip for Organizer/Admin navigation.
- **Tablet (`768px` / `640px–1023px`):** 2-column card grids (`EventCard`, `BookingCard`, `MatchCard`), `24px` horizontal page padding, collapsible filter rows, split-pane chat transitions cleanly between list and thread.
- **Desktop (`1440px` / `>= 1024px`):**
  - **Global Shell & Discovery (`/` , `/events`, `/dashboard`, `/organizer`):** `max-w-7xl` (`1280px`) centered container with `32px` horizontal padding and 3-column `EventCard` / `AttendeeCard` grids (`24px` gap).
  - **Focused Flows (`/events/[eventId]`, `/matches`, `/chat`, `/profile`, `/notifications`):** `max-w-5xl` (`1024px`) or `max-w-6xl` (`1152px`) centered container; `/chat` uses a `360px` left conversation rail + flexible right message pane (`720px` height).
  - **Auth Cards (`/login`, `/register`):** Centered `max-w-md` (`448px`) and `max-w-xl` (`576px`) containers.
  - **Admin Console (`/admin/*`):** `max-w-7xl` (`1280px`) with a `256px` (`w-64`) sticky left `AdminSidebar` and `flex-1` main workspace (`24px`–`32px` gap).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
  sidebar-width: 256px
  navbar-height: 64px
```

## Elevation & Depth

VibeMeet conveys hierarchy through **tonal surface contrast + crisp 1px borders** rather than heavy drop shadows or glassmorphism:

- **Canvas (`#F7F8F4`):** Base page background.
- **Elevated Cards (`#FFFFFF`):** `1px solid #D8E6DF` (`outline-variant`), minimal resting shadow (`0 1px 2px rgba(23, 35, 31, 0.04)`). Interactive cards (`EventCard`, `MatchCard`) lift slightly on hover with `border-color: #BCCAC3` and `0 6px 16px rgba(23, 35, 31, 0.06)`.
- **Recessed Wells (`#ECF3ED`):** Filter bars, empty-state wells, and profile completion tracks sit flush without shadows.
- **Modals, Toasts & Dropdowns:** `1px solid #D8E6DF` with soft ambient shadow (`0 16px 36px -8px rgba(23, 35, 31, 0.14)`) and a subtle `#17231F` `40%` scrim behind modals. No frosted-glass `backdrop-blur` on cards or navbars.

## Shapes

Friendly, structured geometry that feels approachable and trustworthy without bubbly excess.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

- **Buttons & Inputs:** `8px` (`rounded`) or `12px` (`rounded-md`) for primary CTAs.
- **Cards & Containers:** `16px` (`rounded-lg`) for `EventCard`, `BookingCard`, `MatchCard`, `AttendeeCard`, and `NotificationItem`.
- **Modals & Dialogs:** `24px` (`rounded-xl`).
- **Badges, Avatars & Interest Chips:** `9999px` (`rounded-full`).

## Motion & Micro-interaction

Motion is crisp, purposeful, and understated. Interactive controls respond immediately, while modals and drawers enter smoothly and exit cleanly. Nothing loops purely for decoration, and all animations respect `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Warm, clear, encouraging, and grounded. Sound like a thoughtful local club host — never salesy, never thirsty or generic-dating-app cheeky.
- **Capitalisation:** Sentence case for body copy, descriptions, alerts, and form helper text. Title Case for navigation items, primary page headings, and button labels.
- **Terminology:** Always use **VibeMeet**, **Activity / Event** (never "gig"), **Spot** (never "seat"), **QR Check-In Pass**, **24-Hour Post-Event Mixer**, **Private Tag** (reinforce that one-way tags stay secret), and **Mutual Match**.
- **Button Labels:** Use outcome-driven verb phrases (`Book My Spot`, `View QR Ticket`, `Tag Privately`, `Verify & Check In`, `Save Privacy Preferences`) rather than generic `OK` or `Submit`.
- **Empty & Error States:** Every empty state pairs a calm icon well with a clear explanation and a single primary next action (`Explore Activities`). Every error state states what happened in plain language and offers a `Try Again` action.
- **Dates & Codes:** Display 16-character check-in codes and `HH:MM:SS` countdowns in `Source Code Pro` (`mono-md`) with `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Alert** → `@components/alert.html` — `alert-info`
- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Navigation** → `@components/navigation.html` — `navigation-default`
- **Skeleton** → `@components/skeleton.html` — `skeleton-text`, `skeleton-card`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
