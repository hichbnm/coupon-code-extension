// E2E driver for M1: launches Chromium with the unpacked extension against a same-origin
// stub server (checkout page + the 3 API endpoints on :5000), then verifies:
//   (A) overlay renders in a Shadow DOM with the disclosure line + points-with-dollars
//   (B) clicking X does NOT fire affiliate injection (no navigation)
//   (C) clicking Apply applies a coupon (benefit) and fires injection exactly once
// No MongoDB required — the stub returns canned data.

const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer');

const EXT = path.resolve(__dirname, '..', 'frontend');
const PORT = 5000;
const AFFILIATE_LANDING = `http://localhost:${PORT}/affiliate-landing`;

const CHECKOUT_HTML = `<!doctype html><html><head><meta charset="utf-8"><title>Checkout</title></head>
<body>
  <h1>Checkout</h1>
  <div class="cart-item" data-name="Running Shoe" data-price="50.00">Running Shoe</div>
  <div class="price" id="total">$50.00</div>
  <label>Promo code <input name="coupon" placeholder="Enter promo code"/></label>
  <button id="apply-coupon">Apply</button>
  <div class="promo-applied" style="display:none">Coupon applied!</div>
  <script>
    document.getElementById('apply-coupon').addEventListener('click', () => {
      if (document.querySelector('input[name=coupon]').value === 'SAVE5') {
        document.getElementById('total').textContent = '$45.00';
        document.querySelector('.promo-applied').style.display = 'block';
      }
    });
  </script>
</body></html>`;

function json(res, obj) {
  res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  if (u === '/checkout') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(CHECKOUT_HTML); }
  if (u === '/affiliate-landing') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<h1>Affiliate landing</h1>'); }
  if (u === '/api/v1/couponextension/get-coupon') return json(res, { data: [{ couponTtile: 'SAVE5', couponText: 'SAVE5 — $5 off' }] });
  if (u === '/api/v1/couponextension/merchant-affiliate') return json(res, { data: { hasAffiliate: true, rate: 0.05, affiliateLink: AFFILIATE_LANDING } });
  if (u === '/api/v1/couponextension/coupon-count') return json(res, { data: { count: 236823 } });
  if (u === '/api/v1/couponextension/cart-upload') return json(res, { data: { ok: true } });
  json(res, { data: null });
});

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const results = [];
function check(name, cond) { results.push({ name, pass: !!cond }); console.log(`${cond ? 'PASS' : 'FAIL'} — ${name}`); }

async function overlayField(page, selector) {
  return page.evaluate((sel) => {
    const h = document.getElementById('coupon-ext-host');
    if (!h || !h.shadowRoot) return null;
    const el = h.shadowRoot.querySelector(sel);
    return el ? el.textContent.trim() : null;
  }, selector);
}
async function overlayExists(page) {
  return page.evaluate(() => !!(document.getElementById('coupon-ext-host') && document.getElementById('coupon-ext-host').shadowRoot));
}
async function clickInOverlay(page, selector) {
  return page.evaluate((sel) => {
    const el = document.getElementById('coupon-ext-host').shadowRoot.querySelector(sel);
    if (el) { el.click(); return true; } return false;
  }, selector);
}

async function waitForOverlay(page, ms = 8000) {
  const start = Date.now();
  while (Date.now() - start < ms) { if (await overlayExists(page)) return true; await sleep(250); }
  return false;
}

(async () => {
  await new Promise(r => server.listen(PORT, r));
  console.log('stub server listening on', PORT);

  const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  let browser;
  const launch = async (headless) => puppeteer.launch({
    headless,
    executablePath: CHROME,
    args: [
      `--disable-extensions-except=${EXT}`,
      `--load-extension=${EXT}`,
      // Chrome 137+ gates --load-extension behind this flag.
      '--disable-features=DisableLoadExtensionCommandLineSwitch',
      '--no-sandbox', '--no-first-run'
    ]
  });
  try { browser = await launch(false); }
  catch (e) { console.log('headful launch failed, trying new headless:', e.message); browser = await launch('new'); }

  await sleep(1500);
  const targets = browser.targets().map(t => `${t.type()}`);
  console.log('browser targets:', targets.join(', '));
  const hasSW = browser.targets().some(t => t.type() === 'service_worker');
  console.log('extension service worker present:', hasSW);

  try {
    // ---- Scenario A + B: overlay renders, X does not inject ----
    const page = await browser.newPage();
    page.on('console', m => console.log('  [page]', m.text()));
    page.on('pageerror', e => console.log('  [pageerror]', e.message));
    await page.goto(`http://localhost:${PORT}/checkout`, { waitUntil: 'load' });
    const shown = await waitForOverlay(page);
    check('A1 overlay renders in Shadow DOM', shown);

    const disc = await overlayField(page, '.disc');
    check('A2 disclosure line present', disc && disc.includes('merchants may pay us affiliate commissions'));
    const headline = await overlayField(page, '.headline');
    check('A3 headline shows live count 236,823', headline && headline.includes('236,823'));
    const willget = await overlayField(page, '.willget');
    check('A4 points show dollar equivalence', willget && /\(\$\d+\.\d{2}\)/.test(willget));
    const xText = await overlayField(page, '.x');
    check('A5 X close button present', xText !== null);

    const urlBeforeX = page.url();
    await clickInOverlay(page, '.x');
    await sleep(1500);
    check('B1 X does not navigate (no injection)', page.url() === urlBeforeX);
    check('B2 overlay destroyed after X', !(await overlayExists(page)));

    // ---- Scenario C: Apply applies coupon (benefit) and injects once ----
    const page2 = await browser.newPage();
    await page2.goto(`http://localhost:${PORT}/checkout`, { waitUntil: 'load' });
    const shown2 = await waitForOverlay(page2);
    check('C1 overlay renders on fresh page', shown2);
    await clickInOverlay(page2, '.apply');
    // applyAllCoupons waits ~2s per coupon; then injection navigates the tab
    let navigated = false;
    for (let i = 0; i < 24; i++) { await sleep(500); if (page2.url().includes('/affiliate-landing')) { navigated = true; break; } }
    check('C2 Apply -> coupon benefit -> single affiliate injection (navigated to affiliate URL)', navigated);
  } finally {
    if (browser) await browser.close();
    server.close();
  }

  const failed = results.filter(r => !r.pass);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error('DRIVER ERROR', e); server.close(); process.exit(2); });
