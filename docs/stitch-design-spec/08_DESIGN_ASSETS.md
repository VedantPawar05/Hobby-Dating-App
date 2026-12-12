# 08 — Design Assets, Media & Iconography Inventory

Documents all visual assets actually present in the repository vs. runtime-generated assets vs. recommended imagery needed when generating Google Stitch screens.

---

## 1. Repository Asset Audit (Actual Codebase)

- **Static Local Raster Photos / SVGs:** The existing `frontend/` codebase contains **no local static marketing photos, illustrations, or custom SVGs in components** — it relies on Tailwind CSS gradients, Lucide React vector icons, and user/organizer URLs.
- **Homepage Hero Visual (`frontend/src/app/page.js`):** Uses a **pure CSS/Tailwind floating card preview collage** (representing a Morning 5K Run Club card, a 24h Post-Event Mixer status card, and a Mutual Match chat preview card) rather than external photography.
- **Event Cover Banners (`EventCard.js`, `/events/[eventId]`):**
  - Renders `<img src={coverImage} />` when an organizer supplies an HTTP/HTTPS `coverImage` URL (verified via `next.config.js` `images.remotePatterns` allowing `http`/`https` `**`).
  - Falls back automatically to **9 category-specific Tailwind gradient banners** with oversized translucent watermark text (`{category}`) when `coverImage` is empty/null.
- **User Avatars:**
  - Uploaded via `ProfilePhotoUpload.js` → Multer memory buffer → **Cloudinary** (`CLOUDINARY_UPLOAD_FOLDER=hobby-dating/profiles`), stored as HTTPS URL in `User.profilePicture`.
  - Falls back to circular **1–2 letter uppercase initials badges** (`bg-brand-100 text-brand-700`) across `Navbar`, `AttendeeCard`, `Matches`, `Chat`, `EventDetails`, `BlockedUsersList`, and `AdminSettings`.
- **QR Check-In Passes (`/dashboard`):** Dynamically generated on the backend by `qrcode` (`QRCode.toDataURL(...)`) as base64 PNG `qrCodeDataUrl` plus 16-character uppercase hex `checkInCode`.
- **Icons (`lucide-react ^0.468.0`):** Exclusively uses Lucide icons across all pages (`Home`, `Compass`, `LayoutDashboard`, `HeartHandshake`, `MessageSquare`, `Sparkles`, `Shield`, `Bell`, `Calendar`, `MapPin`, `Users`, `QrCode`, `Camera`, `Lock`, `Flag`, `CheckCircle2`, `CheckCheck`, `Clock`, `Award`, `FileCheck2`, `Ticket`, `ShieldAlert`, `History`, `Settings`, `Trash2`, `Send`, `Search`, `Filter`, `LogOut`, `AlertTriangle`, `Upload`).

---

## 2. Recommended Visual Assets for Google Stitch UI Generation

To ensure Google Stitch generates high-craft lifestyle screens for **VIBEMEET** while preserving code fallback compatibility:

1. **Homepage Hero Lifestyle Visuals:**
   - Warm, candid photography of young adults in their 20s–30s laughing after a morning city park run club, bouldering at an indoor climbing gym, or playing evening padel tennis (natural golden-hour lighting, authentic community energy—never stock-model studio poses).
2. **Default Category Cover Photography (10 Categories):**
   - `Running`: City promenade sunrise group run
   - `Hiking`: Scenic ridge trail hikers with backpacks
   - `Badminton` / `Padel` / `Cricket` / `Football` / `Cycling`: Action/court/field group shots
   - `Climbing`: Indoor bouldering wall social session
   - `Cooking`: Cozy group culinary workshop around a wooden counter
   - `Other`: Neighborhood board-game / coffee social table
3. **Custom Brand & Empty-State Illustrations (Optional Polish):**
   - Brand logo mark (`VIBEMEET` emerald pin/spark emblem) + favicon
   - Crisp QR-ticket scan visual badge and subtle confetti/emerald aura for the **Mutual Match Reveal Modal**.
4. **Data Privacy Visual Cue:**
   - Padlock / verified-shield micro-badges reinforcing `"One-way tags remain private"` inside the 24h Mixer and `"QR Check-in Required"` states.
