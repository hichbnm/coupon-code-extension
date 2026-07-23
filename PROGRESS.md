# Coupon Extension — Project Progress

Clean-room build (no Honey/Rakuten source copied). MV3, Google 2025 affiliate-ads
policy compliant.

## Milestone 1 — Compliance overlay + policy hardening ✅ (branch `m1-compliance-overlay`)
- One-gesture=one-injection engine (`frontend/lib/gesture-engine.js`) — unit tested.
- Points-with-dollars (`frontend/lib/points.js`, 1pt=$0.01, redeem 500) — unit tested.
- i18n runtime dictionary (`frontend/lib/i18n.js`, en/es/fr/de/pt/it full) — unit tested.
- Shadow-DOM overlay (`frontend/overlay/overlay.js`): live count headline, found-for-cart,
  standout Apply button, rate banner (shown before injection), never-suppress copy,
  email capture (only if no email), free-stuff sidebar, small upper-left X, disclosure.
- Gated injection: `content.js` drives the engine; `background.js` fires the affiliate
  cookie/redirect only on the benefit-confirmed message.
- Backend: `GET /coupon-count`, `POST /merchant-affiliate`, `POST /cart-upload`;
  `WebsiteModel` gained `affiliateLink` + `rate`; `cartUploadModel` stores name/price/
  currency/timestamp only.
- Triple disclosure: overlay footer + popup footer + options page + `frontend/STORE_LISTING.md`.
- E2E harness (`e2e/stub-and-drive.js`) — needs Chrome for Testing (stable Chrome 137+
  blocks `--load-extension`).
- Gate: `npm run test:fe` (17 tests) green; `npm run build` clean.

## Milestone 2 — Cross-browser packaging (in progress)
Chrome/Edge/Opera (shared Chromium build), Firefox (MV3 diffs), Safari (converter).

## Milestone 3 — Free-gift store (in progress)
Courses (from cart history), 3-mo memberships, NFTs, cryptocurrency, charity donations;
$5 minimum item (500 pts); points redemption with dollar equivalence.

## Milestone 4 — Backend hardening & data (in progress)
Pluggable affiliate provider (DB + network adapter), coupon corpus seeding, price-history
ingestion, MongoDB Atlas config, production deploy, configurable API base.
