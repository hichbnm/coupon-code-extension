// Debug: capture the content script's own console output during an Apply run.
const path = require('path');
const puppeteer = require('puppeteer');
const EXT = path.resolve(__dirname, '..', 'frontend');

(async () => {
  const browser = await puppeteer.launch({
    headless: false, timeout: 120000,
    userDataDir: path.resolve(__dirname, '..', '..', 'deliverables', '.cft-profile'),
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-sandbox', '--no-first-run'],
    defaultViewport: null,
  });
  try {
    const page = await browser.newPage();
    page.on('console', (m) => console.log('[page]', m.text()));
    await page.goto('http://localhost:8081/mock-cart.html', { waitUntil: 'load' });
    const t = Date.now();
    while (Date.now() - t < 10000) {
      const ok = await page.evaluate(() => !!(document.getElementById('coupon-ext-host')?.shadowRoot?.querySelector('.apply')));
      if (ok) break;
      await new Promise((r) => setTimeout(r, 300));
    }
    console.log('--- price element check (page world) ---');
    console.log(await page.evaluate(() => {
      const el = document.querySelector('#price, .price, [itemprop=price], .product-price, span.price, div.price');
      return el ? `matched: <${el.tagName} id=${el.id} class=${el.className}> innerText="${el.innerText}"` : 'NO MATCH';
    }));
    await page.evaluate(() => document.getElementById('coupon-ext-host').shadowRoot.querySelector('.apply').click());
    await new Promise((r) => setTimeout(r, 8000));
    console.log('--- final total ---');
    console.log(await page.evaluate(() => document.getElementById('total').innerText));
  } finally {
    await browser.close();
  }
})();
