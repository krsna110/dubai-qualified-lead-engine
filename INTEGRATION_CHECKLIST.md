# External Integration Preparation Checklist — Dubai Qualified Lead Engine

All external credentials in `js/app.js` (`SITE_CONFIG`) are kept as empty placeholders until supplied.

---

## 1. Google Sheets & Apps Script Backend (`google-apps-script/Code.gs`)
- [ ] Create a new Google Sheet.
- [ ] Open **Extensions → Apps Script** and paste the contents of `google-apps-script/Code.gs`.
- [ ] Run `setupSheetsStructure()` once from the Apps Script editor to create both **`Leads`** and **`Waitlist`** tabs with frozen headers (`Columns A–R`) and Tier conditional formatting (`Hot MQL`, `MQL`, `Review`, `Not MQL`).
- [ ] Click **Deploy → New deployment → Web app**:
  - **Execute as:** `Me`
  - **Who has access:** `Anyone`
- [ ] Copy the deployed Web App URL into `SITE_CONFIG.googleSheetsWebhookUrl` in `js/app.js`.
- **Built-in Protections in `Code.gs`:**
  - Server-side recalculation of **MQL Score (`0–17`)** and **Lead Tier** (never trusts client score alone).
  - Formula-injection sanitization (`sanitizeCell`), strict option/email/phone validation, `websiteHp` honeypot check, 60-second `CacheService` rate limiting, and `Leads`/`Waitlist` duplicate checking.
  - Disqualified leads are **only** written to `Waitlist` when they explicitly click **Join the waitlist**.

---

## 2. Calendly Events (Priority & Review)
Create two separate Calendly event types:
1. **`Free 20-Minute Lead Audit`** (Priority calendar) → paste URL into `SITE_CONFIG.priorityCalendlyUrl`
2. **`Lead Audit – Review`** (Limited slots) → paste URL into `SITE_CONFIG.reviewCalendlyUrl`

Add these **3 required booking-page questions** on **both** Calendly events:
- [ ] *Can your team reply to hot leads within 15 minutes?* (`Yes / No`)
- [ ] *Can you approve ad creatives within 24 hours?* (`Yes / No`)
- [ ] *RERA / BRN licence number* (`Short text`)

*(Note: `buildCalendlyHref()` in `js/app.js` automatically passes `name`, `email`, and `utm_source` / `utm_medium` / `utm_campaign` / `utm_content` query parameters to Calendly.)*

---

## 3. VSL Video & Watch-Time Reveal
- [ ] Host your 4–6 minute VSL on **Wistia**, **Vimeo**, **Vidalytics**, or direct MP4/WebM.
- [ ] Set `SITE_CONFIG.vslVideoUrl` and `SITE_CONFIG.vslProvider` (`'wistia' | 'vimeo' | 'vidalytics' | 'html5'`) in `js/app.js`.
- **Verified Behavior:**
  - CTA (`#hero-main-cta`) stays hidden until **65% watched** (or **90 seconds on mobile `<= 768px`** if not played).
  - `"Skip video, book the audit"` remains visible and opens `audit.html` in a new tab.

---

## 4. Meta Pixel & Conversion Tracking
- [ ] Set `SITE_CONFIG.metaPixelId` in `js/app.js`.
- **Tracked Events:** `PageView`, `video_play`, `video_progress_25`, `video_progress_50`, `video_progress_75`, `cta_click`, `form_start`, `lead_submit` (fires Meta `Lead` with `eventID` for CAPI deduplication), `lead_disqualified`, `kit_open`, `waitlist_join`, `booking_click`.
- [ ] *(Optional Server-Side CAPI)* Forward `eventId`, `email`, `whatsappNumber`, and `sourceUrl` from `Code.gs` or Make/Zapier to Meta Conversions API using the same `eventId` for deduplication.

---

## 5. Remaining Configurable Fields in `SITE_CONFIG` (`js/app.js`)
- [ ] `contactEmail`: Confirm `'hello@dubaileadengine.ae'`
- [ ] `whatsappUrl`: Update `'https://wa.me/971500000000'` to your live business WhatsApp number
- [ ] `remainingSpots`: Set `0`–`5` (or keep `null` to hide pill)
- [ ] `followUpKitUrl`: Leave `''` to use the built-in interactive Follow-Up Kit modal, or paste an external PDF/Notion link
