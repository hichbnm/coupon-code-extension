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

## Notes
- Add your backend authentication logic as needed.
- Extend content/background scripts for more features.
