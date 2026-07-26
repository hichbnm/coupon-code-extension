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

## Milestone 2 — Cross-browser packaging ✅
`node build/build.js` (`npm run build:ext`) → `dist-ext/<target>` folders + zips for
Chrome/Edge/Opera (shared Chromium build) and Firefox (event-page background + gecko id +
min 109). Safari is a documented Xcode `safari-web-extension-converter` step. Runtime-only
allowlist (no test/docs shipped).

## Milestone 3 — Free-gift store ✅
`src/app/modules/freegift/`: catalog, eligibility (sidebar), cart-driven course
suggestions, transaction-safe redeem (atomic debit + refund-on-failure), redemption
history, admin item create. Extensible item types (COURSE/MEMBERSHIP/NFT/CRYPTO/DONATION).
$5 (500 pt) floor enforced in zod + schema + service. Storefront page
(`frontend/store/`), popup entry, overlay sidebar wired to `/freegift/eligible`.
Seed: `npm run seed:freegifts`.

## Milestone 4 — Backend hardening & data ✅
Pluggable `AffiliateProvider` (`src/app/modules/affiliate/`: DbLinkProvider +
NetworkApiProvider stub + config-selected factory), wired into `trackAffiliate`. Env
hardening with zod (fail-soft; `STRICT_ENV=true` to fail fast). `server.ts` binds to
`config.port` (Railway-ready). Coupon corpus seeding (`npm run seed:coupons`).
Price-history ingestion module (Puppeteer scrape, manual endpoints + optional interval
job). Deploy runbook in `DEPLOY.md`.

## UI/UX + spec-gap pass ✅
- Popup fully redesigned (brand header + logo, segmented tabs, card system, primary
  Apply CTA, coupon tickets, collapsed Advanced/admin tools) — same element ids, no
  logic breakage.
- Dollar equivalence on every points display (popup balance, history, redeem button,
  best coupon) — spec: "show the dollar equivalence everywhere".
- Popup localized via data-i18n (22 keys × 6 locales).
- Overlay: logo+brand header; result state after Apply — "You saved $X with CODE!"
  (+points) or "Best price guaranteed" when no coupon works (spec).
- Overlay reopens when the cart changes and coupons exist (spec) — injection still
  requires a fresh user click (policy).
- Unknown-coupon saving is evidence-based (price drop / success message), not a stub.
- Store page restyled to the same design system.

## Verification
`npm run test:fe` (17 tests) green · `npm run build` clean · `npm run build:ext` produces
all packages. E2E driver `e2e/stub-and-drive.js` needs Chrome for Testing (stable Chrome
137+ blocks `--load-extension`).
