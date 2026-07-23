# Coupon Extension Starter

This is a Manifest V3 browser extension starter that connects to your backend API.

## Features
- Popup UI to fetch and display coupons from backend
- Content script (for future auto-apply logic)
- Background script
- Modular API utility

## Setup
1. Update `utils/api.js` with your backend URL if needed.
2. Load the `frontend` folder as an unpacked extension in Chrome/Edge/Opera/Firefox (with MV3 support).
3. Click the extension icon and use the popup to fetch coupons.

## File Structure
- `manifest.json`: Extension manifest
- `popup/`: Popup UI (HTML, JS, CSS)
- `content.js`: Content script
- `background.js`: Background service worker
- `utils/api.js`: API utility for backend calls
- `icons/`: Place your icon128.png here

## Manual overlay test (M1)
The compliance overlay only appears on affiliate merchants at a cart/checkout page.
To verify locally:
1. Seed a website record in Mongo whose `url` matches your test host and set an
   `affiliateLink` and a `rate` (e.g. `0.05`), plus at least one coupon in `couponList`
   (include the code `SAVE5` to exercise the mock benefit).
2. Load the `frontend` folder as an unpacked extension.
3. Serve `frontend/test/fixtures/mock-cart.html` from a local server whose host matches
   the seeded record, and open it.
4. Confirm: overlay renders top-right with a small **X on the upper-left**; points show
   dollars (`N points ($D.DD)`); the disclosure line "merchants may pay us affiliate
   commissions." is visible; the rate banner shows before any injection.
5. Click **X** → no `AFFILIATE_INJECT` in the background console. Click **Apply** with
   `SAVE5` present → coupon applies, then exactly one `AFFILIATE_INJECT`. Change the cart
   item and confirm a fresh click is required.

## Unit tests
Run `npm run test:fe` from the repo root (Node 24+). Covers the points formatting,
the one-gesture state machine, and i18n locale selection.

## Notes
- Add your backend authentication logic as needed.
- Extend content/background scripts for more features.
