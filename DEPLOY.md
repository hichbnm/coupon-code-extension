# Deployment & Data Runbook (M4)

## Quick local restart (verified working)
Three terminals from the repo root (no Atlas needed — uses the local Mongo in `.mongo-data`):
```powershell
# 1) local MongoDB (keep open)
node scripts/dev-mongo.js
# 2) backend (keep open)
$env:DATABASE_URL='mongodb://127.0.0.1:27017/couponext'; npm run dev
# 3) mock store (keep open; 8080 is taken by NVIDIA Broadcast on this PC)
npx http-server frontend/test/fixtures -p 8081 -s
```
Re-seed only if the DB is fresh: same `$env:DATABASE_URL` then `npm run seed:localtest`
and `npm run seed:freegifts`. Extension: load `frontend/` unpacked; test page:
http://localhost:8081/mock-cart.html (SAVE5 works, WELCOME10 fails).

## 1. MongoDB Atlas (free tier works for testing)
1. Create a free cluster at cloud.mongodb.com.
2. Create a DB user scoped to one database; copy the `mongodb+srv://…` connection string.
3. Network Access: allow your host's egress IPs (or `0.0.0.0/0` if the platform's IPs
   aren't static).
4. Put the URI in `.env` as `DATABASE_URL=`.

## 2. Environment variables
Required: `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_EXPIRES_IN`,
`JWT_REFRESH_EXPIRES_IN`. Optional (have safe defaults): `PORT` (default 5000),
`BCRYPT_SALT_ROUNDS` (10), `NODE_ENV`, `CLIENT_SIDE_URL`, `extension_sending_email`,
`extension_email_app_pass`.

New in M4:
- `AFFILIATE_PROVIDER` = `db` (default) or `network`.
- `AFFILIATE_NETWORK_NAME` = `skimlinks|cj|impact|rakuten` (+ `AFFILIATE_NETWORK_API_BASE_URL`,
  `AFFILIATE_NETWORK_API_KEY`, `AFFILIATE_NETWORK_PUBLISHER_ID`) — only when provider=network.
- `PRICE_INGESTION_INTERVAL_MIN` = minutes between scheduled price scrapes (`0` = disabled).
- `STRICT_ENV=true` makes env validation fail-fast (recommended in production).

Config validation is fail-soft by default (logs issues, falls back to raw values) so an
existing working `.env` is never broken by a new key.

## 3. Seed data
- `npm run seed:coupons` — loads `src/scripts/data/coupons.seed.json` (merchants +
  coupons + affiliate link/rate). Idempotent.
- `npm run seed:freegifts` — loads course category map + sample gift catalog (all ≥ 500 pts).

## 4. Run locally
```
npm install
npm run dev      # ts-node-dev on PORT (default 5000)
```

## 5. Deploy to Railway
1. `railway login` (or use the Railway MCP `whoami`).
2. Create project + a Node service from this repo.
3. Set the env vars above (do NOT set `PORT` — Railway injects it; `server.ts` binds to
   `config.port`).
4. Railway's Nixpacks runs `npm install && npm run build`, then `npm start`
   (`node dist/server.js`).
5. Puppeteer note: the price-ingestion scraper needs Chromium system libraries. On
   Railway either add a `nixpacks.toml` with the apt packages or rely on Puppeteer's
   bundled Chromium; launch already uses `--no-sandbox --disable-setuid-sandbox`.
   Check logs after first deploy — this is the most common Railway+Puppeteer snag.
6. Generate a public HTTPS domain; use it as the extension's API base (next section).

## 6. Point the extension at production
The extension defaults to `http://localhost:5000/api/v1` for development. For a
production build, set the backend origin in these four files (single line each) to your
Railway HTTPS URL, then run `npm run build:ext`:
- `frontend/background.js`
- `frontend/content.js`
- `frontend/popup/popup.js`
- `frontend/utils/api.js`
- `frontend/store/store.js`

(HTTPS is required — a mixed-content `http://localhost` call is blocked on https store
pages.) Follow-up: centralize these into one `config.js` + a dev override field in the
options page.

## 7. Price ingestion
- Scheduled: set `PRICE_INGESTION_INTERVAL_MIN` (e.g. `360` for every 6h). Requires a
  `productPagePriceSelector` on the merchant's `WebsiteModel` record.
- Manual (admin token): `POST /api/v1/price-ingestion/ingest {productUrl}` or
  `POST /api/v1/price-ingestion/run-batch`.

## 8. Affiliate provider
Default `db` uses per-merchant `affiliateLink`+`rate` in `WebsiteModel`. To switch to a
network later, set `AFFILIATE_PROVIDER=network` + the `AFFILIATE_NETWORK_*` vars and wire
`NetworkApiProvider.callNetwork()` to the network's link API. No other code changes.
