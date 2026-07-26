// screenshots.js — drives the REAL extension in Chrome for Testing and captures every
// feature live for the client report. Requires: local Mongo + backend (:5000) + fixture
// server (:8081) running, and `npx puppeteer browsers install chrome` done once.
// Usage: node e2e/screenshots.js
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer');

const EXT = path.resolve(__dirname, '..', 'frontend');
const OUT = path.resolve(__dirname, '..', '..', 'deliverables', 'screens');
const CART = 'http://localhost:8081/mock-cart.html';
const CART_NC = 'http://localhost:8081/mock-cart-nocoupon.html';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function note(name, ok, extra = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
}

async function shot(page, name) {
  const file = path.join(OUT, name + '.png');
  await page.screenshot({ path: file });
  console.log('  📸', name + '.png');
}

// Redirect the popup's "active tab" lookup to the real store tab, exactly as when a
// user opens the popup while browsing the store. Rendering, messaging and data stay real.
async function stubActiveTab(page, urlPattern) {
  await page.evaluateOnNewDocument((pattern) => {
    const origQuery = chrome.tabs.query.bind(chrome.tabs);
    chrome.tabs.query = (q, cb) => {
      if (q && q.active) return origQuery({ url: pattern }, (tabs) => cb(tabs));
      return origQuery(q, cb);
    };
  }, urlPattern);
}

function inOverlay(page, fn, ...args) {
  return page.evaluate((fnStr, ...a) => {
    const host = document.getElementById('coupon-ext-host');
    if (!host || !host.shadowRoot) return null;
    return eval(fnStr)(host.shadowRoot, ...a);
  }, fn.toString(), ...args);
}

async function waitOverlay(page, ms = 10000) {
  const t = Date.now();
  while (Date.now() - t < ms) {
    const ok = await page.evaluate(() => !!(document.getElementById('coupon-ext-host')?.shadowRoot?.querySelector('.card')));
    if (ok) return true;
    await sleep(300);
  }
  return false;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    headless: false,
    timeout: 120000,
    protocolTimeout: 120000,
    userDataDir: path.join(OUT, '..', '.cft-profile'),
    args: [
      `--disable-extensions-except=${EXT}`,
      `--load-extension=${EXT}`,
      '--no-sandbox', '--disable-setuid-sandbox',
      '--no-first-run', '--window-size=1280,860', '--lang=en-US',
    ],
    defaultViewport: null,
  });

  try {
    const sw = await browser.waitForTarget((t) => t.type() === 'service_worker', { timeout: 15000 });
    const extId = new URL(sw.url()).host;
    note('extension loaded', true, extId);
    const popupUrl = `chrome-extension://${extId}/popup/popup.html`;

    // ---------- store tab (kept open; popup pages target it) ----------
    const cartPage = await browser.newPage();
    await cartPage.setCacheEnabled(false);
    await cartPage.setViewport({ width: 1100, height: 760, deviceScaleFactor: 1.5 });
    await cartPage.goto(CART, { waitUntil: 'load' });

    // ---------- 1) OVERLAY: initial compliance window ----------
    note('overlay renders on cart', await waitOverlay(cartPage));
    await sleep(800);
    await shot(cartPage, '10-overlay-cart');

    // sidebar expanded (hover)
    await cartPage.evaluate(() => {
      const side = document.getElementById('coupon-ext-host').shadowRoot.querySelector('.side');
      side.style.width = '230px'; side.style.whiteSpace = 'normal';
      const l = side.querySelector('.side-list'); if (l) l.style.display = 'block';
    });
    await sleep(300);
    await shot(cartPage, '11-overlay-sidebar');
    await cartPage.evaluate(() => {
      const side = document.getElementById('coupon-ext-host').shadowRoot.querySelector('.side');
      side.style.width = ''; side.style.whiteSpace = '';
      const l = side.querySelector('.side-list'); if (l) l.style.display = '';
    });

    // ---------- 2) POPUP: auth ----------
    const popup = await browser.newPage();
    await popup.setViewport({ width: 360, height: 620, deviceScaleFactor: 2 });
    await stubActiveTab(popup, 'http://localhost:8081/*');
    await popup.goto(popupUrl, { waitUntil: 'networkidle2' });
    // idempotent runs: wipe any auth/session left by a previous capture
    await popup.evaluate(() => new Promise((r) => chrome.storage.local.clear(r)));
    await popup.evaluate(() => localStorage.clear());
    await popup.reload({ waitUntil: 'networkidle2' });
    await sleep(600);
    await shot(popup, '01-welcome-login');
    await popup.click('#mode-signup');
    await sleep(300);
    await shot(popup, '02-signup');

    // ---------- 3) sign up a fresh account through the real UI ----------
    const email = `client.demo.${Date.now()}@couponsaver.test`;
    await popup.type('#signup-first', 'Client');
    await popup.type('#signup-last', 'Demo');
    await popup.type('#signup-email', email);
    await popup.type('#signup-password', 'Passw0rd!123');
    await popup.click('#signup-btn');
    const loggedIn = await popup.waitForFunction(
      () => !document.getElementById('tabs').classList.contains('hidden-tabs'),
      { timeout: 15000 }
    ).then(() => true).catch(() => false);
    note('signup + auto-login works', loggedIn, email);
    await sleep(600);

    // ---------- 4) COUPONS tab against the live store tab ----------
    await popup.click('#fetch-coupons');
    await sleep(1200);
    await popup.click('#add-watchlist');
    await sleep(1500);
    await popup.click('#price-history');
    await sleep(1800);
    const chartShown = await popup.evaluate(() => {
      const c = document.getElementById('price-history-chart');
      return c && c.style.display !== 'none';
    });
    note('price-history chart rendered', chartShown);
    await shot(popup, '03-coupons-tab');
    // scroll to the chart card for a focused shot
    await popup.evaluate(() => document.getElementById('price-history-container').scrollIntoView({ block: 'center' }));
    await sleep(300);
    await shot(popup, '04-price-history');

    // ---------- 5) REWARDS ----------
    await popup.click('#rewards-tab-btn');
    await sleep(600);
    for (let i = 0; i < 3; i++) {
      await popup.evaluate(() => document.getElementById('earn-demo').click());
      await sleep(900);
    }
    await popup.evaluate(() => document.getElementById('rewards-tab-btn').click()); // refresh loads
    await sleep(1000);
    await popup.evaluate(() => document.querySelector('.panels').scrollTo(0, 0));
    await sleep(300);
    const balanceTxt = await popup.$eval('#rewards-balance', (el) => el.textContent.trim());
    note('rewards balance shows', Number(balanceTxt.replace(/,/g, '')) > 0, balanceTxt + ' pts');
    await shot(popup, '05-rewards');

    // ---------- 6) PROFILE ----------
    await popup.click('#profile-tab-btn');
    await sleep(400);
    await popup.evaluate(() => document.getElementById('load-profile').click());
    await sleep(1000);
    await shot(popup, '06-profile');

    // ---------- 7) FREE GIFTS STORE ----------
    const store = await browser.newPage();
    await store.setViewport({ width: 900, height: 700, deviceScaleFactor: 1.5 });
    await store.goto(`chrome-extension://${extId}/store/store.html`, { waitUntil: 'networkidle2' });
    await sleep(1200);
    const items = await store.$$eval('.card', (els) => els.length);
    note('store catalog renders', items > 0, items + ' cards');
    await shot(store, '07-gift-store');

    // ---------- 8) OPTIONS / disclosure ----------
    const opts = await browser.newPage();
    await opts.setViewport({ width: 700, height: 500, deviceScaleFactor: 1.5 });
    await opts.goto(`chrome-extension://${extId}/options.html`, { waitUntil: 'load' });
    await sleep(300);
    await shot(opts, '08-options-disclosure');
    await opts.close();

    // ---------- 9) APPLY: coupon applied + gated affiliate redirect ----------
    await cartPage.bringToFront();
    await cartPage.evaluate(() => document.getElementById('coupon-ext-host').shadowRoot.querySelector('.apply').click());
    // codes are typed sequentially (~2s each); wait for the result card
    let saved = false;
    for (let i = 0; i < 30; i++) {
      await sleep(500);
      const r = await cartPage.evaluate(() => {
        const sr = document.getElementById('coupon-ext-host')?.shadowRoot;
        return sr?.querySelector('.result') ? sr.querySelector('.result .big').textContent : null;
      }).catch(() => null);
      if (r) { saved = /saved/i.test(r); break; }
    }
    note('coupon applied, savings result card', saved);
    await shot(cartPage, '12-overlay-saved');
    // gated injection navigates to the affiliate landing
    let landed = false;
    for (let i = 0; i < 20; i++) { await sleep(500); if (cartPage.url().includes('affiliate-landing')) { landed = true; break; } }
    note('affiliate redirect fired ONLY after click+benefit', landed, cartPage.url());
    await sleep(400);
    await shot(cartPage, '13-affiliate-landing');

    // ---------- 10) BEST PRICE GUARANTEED (no coupon works, NO redirect) ----------
    const nc = await browser.newPage();
    await nc.setCacheEnabled(false);
    await nc.setViewport({ width: 1100, height: 760, deviceScaleFactor: 1.5 });
    await nc.goto(CART_NC, { waitUntil: 'load' });
    note('overlay renders on no-coupon cart', await waitOverlay(nc));
    const urlBefore = nc.url();
    await nc.evaluate(() => document.getElementById('coupon-ext-host').shadowRoot.querySelector('.apply').click());
    let bpg = false;
    for (let i = 0; i < 30; i++) {
      await sleep(500);
      const r = await nc.evaluate(() => {
        const sr = document.getElementById('coupon-ext-host')?.shadowRoot;
        return sr?.querySelector('.result') ? sr.querySelector('.result .big').textContent : null;
      }).catch(() => null);
      if (r) { bpg = /best price/i.test(r); break; }
    }
    note('"Best price guaranteed" when no code works', bpg);
    await sleep(2500);
    note('NO redirect without benefit (policy)', nc.url() === urlBefore);
    await shot(nc, '14-best-price-guaranteed');
    await nc.close();

  } finally {
    await browser.close();
  }

  const fails = results.filter((r) => !r.ok);
  console.log(`\n${results.length - fails.length}/${results.length} live checks passed`);
  fs.writeFileSync(path.join(OUT, '_results.json'), JSON.stringify(results, null, 2));
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error('DRIVER ERROR:', e); process.exit(2); });
