# 07 — Design System & Component Architecture (Existing + Target Brand: VIBEMEET)

Documents both the **exact implemented Tailwind/component tokens** in the current repository AND the **VIBEMEET brand design specification** intended for Google Stitch UI generation.

---

## 1. Existing Implemented Design Tokens (`frontend/tailwind.config.js` & `globals.css`)

### 1.1 Color Palette (Current Codebase)
- **Primary Brand Scale (`brand` — Emerald/Teal):**
  - `brand-50`: `#ecfdf5`
  - `brand-100`: `#d1fae5`
  - `brand-200`: `#a7f3d0`
  - `brand-300`: `#6ee7b7`
  - `brand-400`: `#34d399`
  - `brand-500`: `#10b981`
  - `brand-600`: `#059669` *(Primary CTAs, active tabs, selected chips, chat self bubbles, links)*
  - `brand-700`: `#047857` *(Hover states, brand text accents)*
  - `brand-800`: `#065f46`
  - `brand-900`: `#064e3b`
- **Surface & Neutral Scale (`surface` — Slate):**
  - `surface-50`: `#f8fafc` *(Global page canvas `bg-surface-50`)*
  - `surface-100`: `#f1f5f9` *(Muted wells, pills, skeleton backgrounds)*
  - `surface-200`: `#e2e8f0` *(Standard 1px card/input borders)*
  - `surface-300`: `#cbd5e1`
  - `surface-800`: `#1e293b`
  - `surface-900`: `#0f172a` *(Primary headings & body ink)*
- **Semantic Status Colors (`StatusBadge.js`):**
  - **Success / Confirmed / Published / Approved / Active / Checked-in / Resolved:** `emerald-50` bg, `emerald-700` text, `emerald-200` border.
  - **Pending / Open / Action Recommended:** `amber-50` bg, `amber-800` text, `amber-200` border.
  - **Danger / Suspended / Rejected / Cancelled:** `red-50` or `rose-50` bg, `red-700`/`rose-700` text, `red-200`/`rose-200` border.
  - **Completed / Under Review:** `blue-50` bg, `blue-700` text, `blue-200` border.
  - **Admin Role Badge:** `purple-50` bg, `purple-700` text, `purple-200` border.
  - **Organizer Role Badge:** `brand-50` bg, `brand-700` text, `brand-200` border.
- **Category Card Fallback Gradients (`EventCard.js`):**
  - Running (`emerald-600 -> teal-800`), Hiking (`amber-600 -> stone-800`), Badminton (`blue-600 -> indigo-800`), Football (`green-600 -> emerald-900`), Cycling (`cyan-600 -> blue-800`), Padel (`purple-600 -> indigo-900`), Climbing (`orange-600 -> amber-900`), Cooking (`rose-600 -> red-800`), Other/Cricket (`slate-600 -> slate-800`).

### 1.2 Typography & Layout Grid (Current Codebase)
- **Font Family:** Default system geometric sans (`system-ui, sans-serif`) via Tailwind `font-sans`; monospace (`font-mono`) used for QR `checkInCode`, `MixerCountdown`, and `"DELETE"` confirmation input.
- **Headings:** Bold/Extrabold (`font-extrabold tracking-tight`), sizes `text-2xl sm:text-3xl` for inner headers, larger hero H1 on `/`.
- **Labels:** Micro uppercase labels (`text-xs font-semibold uppercase tracking-wider text-surface-700`).
- **Containers:**
  - `Navbar` & `(main)` pages: `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`
  - Focused flows (`/events/[eventId]`, `/matches`, `/chat`, `/notifications`): `max-w-4xl`, `max-w-5xl`, or `max-w-6xl`
  - Auth cards (`/login`, `/register`): `max-w-md` and `max-w-xl`
  - Admin layout: `max-w-7xl` with `lg:w-64` sticky left sidebar (`AdminSidebar`) + `flex-1` main pane.

### 1.3 Core Reusable UI Primitives (`frontend/src/components/`)
| Component | Variants / Props | Visual Rules |
|---|---|---|
| `Button.js` | `variant`: `primary`, `secondary`, `outline`, `ghost`, `danger`; `size`: `sm`, `md`, `lg`; `loading` | Rounded-xl/lg, inline `Loader2` spinner when `loading=true`, disabled opacity |
| `Input.js` | `label`, `error`, `helperText` | `rounded-lg border-surface-200 px-3.5 py-2.5 text-sm`, `focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600` |
| `Card.js` | `Card`, `CardHeader`, `CardBody`, `CardFooter`, `hover` | `bg-white border border-surface-200 rounded-xl shadow-sm` |
| `Modal.js` | `isOpen`, `title`, `maxWidth` | `backdrop-blur-sm bg-surface-900/40`, `rounded-2xl shadow-xl`, Escape + backdrop click close |
| `ConfirmDialog.js` | `confirmVariant`, `showReason`, `requireReason` | Warning icon header, description, optional/required `textarea`, Cancel + Confirm buttons |
| `StatusBadge.js` | `value`, `label` | Pill badge replacing underscores with spaces |
| `PaginationBar.js` | `pagination`, `onPageChange` | `Page X of Y (N total)` + `Prev` / `Next` outline buttons |
| `BackButton.js` | `fallbackHref` | Ghost-style `← Back` action on inner non-home, non-admin pages |
| `LoadingState.js` / `EmptyState.js` / `ErrorState.js` | Standardized async UI containers | Used consistently across all 23 routes |

---

## 2. Target Google Stitch Brand Identity: **VIBEMEET**

When generating the complete redesigned UI in **Google Stitch** (per Part 8 specification), apply the **VIBEMEET** brand identity over the exact functional layout and data contracts documented in Sections 02–06:

- **Brand Name:** **VIBEMEET**
- **Tagline:** *Show Up. Connect Real.* (or *Activity-First Social Discovery & Dating*)
- **Visual Personality:** Energetic yet grounded outdoor & social club aesthetic — crisp airy slate-white surfaces paired with deep emerald/teal (`#059669` / `#064e3b`) primary accents, warm amber (`#f59e0b`) scarcity/mixer highlights, and rose-coral (`#f43f5e`) only for mutual-match reveal & safety badges.
- **Logo Concept for Stitch:** Geometric rounded square badge featuring a stylized `"V"` + spark/meetup pin mark in `#059669` emerald paired with `"VIBEMEET"` bold wordmark (`font-extrabold tracking-tight`).
- **Consistency Rule for Stitch:** Preserve every functional control, field, tab, modal, badge, and role-gated navigation link from the actual codebase while replacing any legacy `"Ricoz"` or generic `"Hobby Dating"` placeholder copy with `"VIBEMEET"` across:
  - Navbar logo & sub-tagline
  - Login CTA (`"Sign In to VIBEMEET"`)
  - Registration header (`"Create Your VIBEMEET Account"`)
  - Match cards (`"VIBEMEET Member"`, `"shared VIBEMEET activity"`)
  - Report confirmation & Account Safety copy
  - Admin Console (`"VIBEMEET Moderation"`).
