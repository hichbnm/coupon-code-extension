// content.js - Injected into shopping sites to auto-apply coupons and collect product data
// NOTE: Converted to non-module (no import) so it always executes as a classic content script.
//       We inline minimal API helpers & site configs to avoid ESM import issues causing the popup
//       to think the extension is not active.

// ---- Inline minimal API helpers ----
const API_BASE = 'http://localhost:5000/api/v1'; // Use https tunnel (ngrok) in production to avoid mixed content on https pages.
async function apiJson(url, opts={}) {
  const res = await fetch(url, { credentials: 'include', ...opts });
  if (!res.ok) throw new Error('Request failed');
  return res.json();
}
async function fetchCoupons(domain) {
  try {
    const r = await fetch(`${API_BASE}/couponextension/get-coupon`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ url: domain })
    });
    if (!r.ok) return [];
    const j = await r.json();
    return j.data || [];
  } catch { return []; }
}
async function saveCoupon(domain, code, description='') {
  try {
    await fetch(`${API_BASE}/couponextension/add-coupon`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ websiteUrl: domain, couponTtile: code, couponText: description || code })
    });
  } catch {}
}
async function addToWatchlist(userId, product) {
  try {
    await fetch(`${API_BASE}/couponextension/add-product-touser`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
  body: JSON.stringify({ userid: userId, productUrl: product.url, productTitle: product.title, productImage: product.image, price: product.price })
    });
  } catch {}
}
async function getPriceHistory(productUrl) {
  try {
    const r = await fetch(`${API_BASE}/couponextension/get-product-details`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ productUrl })
    });
    if (!r.ok) return [];
    const j = await r.json();
    return j.data?.product?.priceHistory || [];
  } catch { return []; }
}
async function comparePrices(title) {
  try {
    const r = await fetch(`${API_BASE}/couponextension/get-smiliar-products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ productTitle: title })
    });
    if (!r.ok) return {};
    const j = await r.json();
    return j.data || {};
  } catch { return {}; }
}
async function trackAffiliate(domain, productUrl) {
  try {
  await fetch(`${API_BASE}/couponextension/affiliate/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ domain, productUrl })
    });
  } catch {}
}

// Helper function to find elements containing specific text
function findElementByText(selector, text) {
  const elements = document.querySelectorAll(selector);
  for (const el of elements) {
    if (el.textContent && el.textContent.toLowerCase().includes(text.toLowerCase())) {
      return el;
    }
  }
  return null;
}

// Helper function to find coupon input by proximity to coupon-related text
function findCouponInputByContext() {
  // Look for text that might indicate a coupon section
  const couponTexts = ['coupon', 'promo', 'discount', 'code', 'voucher', 'gift card'];
  
  // Get all elements that might contain text
  const allElements = document.querySelectorAll('*');
  
  for (const text of couponTexts) {
    for (const el of allElements) {
      if (el.textContent && el.textContent.toLowerCase().includes(text.toLowerCase())) {
        // Look for input fields near these text elements
        const container = el.closest('div, form, section') || el.parentElement;
        if (container) {
          const nearbyInput = container.querySelector('input[type="text"], input:not([type]), input[type=""]');
          if (nearbyInput) {
            console.log('Extension: Found input near coupon text:', text, nearbyInput);
            return nearbyInput;
          }
        }
      }
    }
  }
  return null;
}
function normalizePriceText(txt) {
  if (!txt) return null;
  // Remove non-numeric except dot and comma, convert commas when appropriate
  const cleaned = txt.replace(/[^0-9.,]/g, '').trim();
  if (!cleaned) return null;
  // If there are both comma and dot, assume comma is thousands separator
  if (cleaned.indexOf(',') > -1 && cleaned.indexOf('.') > -1) {
    return cleaned.replace(/,/g, '');
  }
  // If only comma present and groups look like decimals (e.g., 12,99) convert comma to dot
  if (cleaned.indexOf(',') > -1 && cleaned.split(',')[1].length <= 2) {
    return cleaned.replace(/,/g, '.');
  }
  return cleaned;
}
function parsePriceGeneric(txt) {
  const s = normalizePriceText(txt);
  if (!s) return null;
  const m = s.match(/\d+(\.\d{1,2})?/);
  return m ? parseFloat(m[0]) : null;
}
function parsePriceFromMeta() {
  const metaSelectors = [
    'meta[itemprop=price]',
    'meta[property="product:price:amount"]',
    'meta[name="price"]'
  ];
  for (const sel of metaSelectors) {
    const el = document.querySelector(sel);
    if (el) return parsePriceGeneric(el.getAttribute('content') || el.getAttribute('value') || el.innerText);
  }
  return null;
}

const siteConfigs = [
  // Amazon family
  { domains: ['amazon.com','www.amazon.com','amazon.co.uk','amazon.ca','amazon.in','smile.amazon.com'], selectors: { price: '#priceblock_ourprice, #priceblock_dealprice, span.a-price .a-offscreen', couponInput: 'input[id*=coupon], input[name*=coupon]', applyButton: 'button[id*=apply], input[id*=apply]' }, parsePrice: parsePriceGeneric, extractProduct: () => { const title = document.querySelector('#productTitle')?.innerText.trim() || document.title; const image = document.querySelector('#landingImage, img[data-old-hires]')?.src || document.querySelector('img')?.src; const priceText = document.querySelector('#priceblock_ourprice, #priceblock_dealprice, span.a-price .a-offscreen')?.innerText || document.querySelector('span.offer-price')?.innerText; return { id: (location.pathname.match(/\/([A-Z0-9]{10})(?:[/.]|$)/i)||[])[1] || null, title, price: parsePriceGeneric(priceText) || parsePriceFromMeta(), image, url: location.href }; } },
  // eBay family
  { domains: ['ebay.com','www.ebay.com','ebay.co.uk','ebay.de','ebay.ca','pay.ebay.com'], selectors: { price: '#prcIsum, #mm-saleDscPrc, span[itemprop="price"], .notranslate, .checkout-price, .total-price, [data-testid*="price"]', couponInput: 'input[name*=coupon], input[name*=promocode], input[name*=promo], input[name*=code], input[id*=coupon], input[id*=promo], input[id*=code], input[placeholder*=coupon], input[placeholder*=promo], input[placeholder*=code], input[placeholder*="enter"], input[placeholder*="Enter"], input[data-testid*=coupon], input[data-testid*=promo], input[data-testid*=code]', applyButton: 'button[name*=apply], button[data-testid*=apply], button[class*=apply], input[type=submit][value*=apply]' }, parsePrice: parsePriceGeneric, extractProduct: () => { const titleEl = document.querySelector('#itemTitle'); let title = titleEl ? titleEl.innerText.replace('Details about  \u00A0','').trim() : (document.querySelector('h1')?.innerText.trim() || document.title); const image = document.querySelector('#icImg')?.src || document.querySelector('img')?.src; const priceText = document.querySelector('#prcIsum')?.innerText || document.querySelector('#mm-saleDscPrc')?.innerText || document.querySelector('span[itemprop="price"]')?.getAttribute('content') || document.querySelector('.notranslate')?.innerText; return { id: (location.pathname.match(/\/(itm|viewitem)\/(\d+)/)||[])[2] || null, title, price: parsePriceGeneric(priceText) || parsePriceFromMeta(), image, url: location.href }; } },
  // Walmart
  { domains: ['walmart.com','www.walmart.com'], selectors: { price: 'span[data-automation-id=price], span.price-characteristic', couponInput: 'input[name*=promo], input[name*=coupon]', applyButton: 'button[name*=apply]' }, parsePrice: parsePriceGeneric, extractProduct: () => { const title = document.querySelector('h1')?.innerText.trim() || document.title; const image = document.querySelector('img')?.src; const priceText = document.querySelector('span[data-automation-id=price], span.price-characteristic')?.innerText; return { id: (location.pathname.match(/\/(\d+)(?:[/.]|$)/)||[])[1] || null, title, price: parsePriceGeneric(priceText) || parsePriceFromMeta(), image, url: location.href }; } },
  // Target
  { domains: ['target.com','www.target.com'], selectors: { price: '.h-text-bs, [data-test=product-price], .product-price', couponInput: 'input[name*=coupon], input[id*=coupon]', applyButton: 'button[name*=apply]' }, parsePrice: parsePriceGeneric, extractProduct: () => { const title = document.querySelector('h1')?.innerText.trim() || document.title; const image = document.querySelector('img')?.src; const priceText = document.querySelector('.h-text-bs, [data-test=product-price], .product-price')?.innerText; return { id: (location.pathname.match(/\/(\d+)(?:[/.]|$)/)||[])[1] || null, title, price: parsePriceGeneric(priceText) || parsePriceFromMeta(), image, url: location.href }; } },
  // BestBuy
  { domains: ['bestbuy.com','www.bestbuy.com'], selectors: { price: '.priceView-hero-price .sr-only, .priceView-customer-price', couponInput: 'input[name*=promo], input[name*=coupon]', applyButton: 'button[name*=apply]' }, parsePrice: parsePriceGeneric, extractProduct: () => { const title = document.querySelector('.sku-title h1')?.innerText.trim() || document.title; const image = document.querySelector('.primary-image')?.src || document.querySelector('img')?.src; const priceText = document.querySelector('.priceView-hero-price .sr-only, .priceView-customer-price')?.innerText; return { id: (location.pathname.match(/\/p\/(\d+)/)||[])[1] || null, title, price: parsePriceGeneric(priceText) || parsePriceFromMeta(), image, url: location.href }; } },
  // AliExpress / Ali family
  { domains: ['aliexpress.com','www.aliexpress.com'], selectors: { price: '.product-price-value, .product-price-original', couponInput: 'input[name*=coupon], input[id*=coupon]', applyButton: 'button' }, parsePrice: parsePriceGeneric, extractProduct: () => { const title = document.querySelector('.product-title-text')?.innerText.trim() || document.title; const image = document.querySelector('.magnifier-image')?.src || document.querySelector('img')?.src; const priceText = document.querySelector('.product-price-value')?.innerText; return { id: (location.pathname.match(/\/(\d+)(?:[/.]|$)/)||[])[1] || null, title, price: parsePriceGeneric(priceText) || parsePriceFromMeta(), image, url: location.href }; } },
  // Etsy
  { domains: ['etsy.com','www.etsy.com'], selectors: { price: '.wt-text-title-03, [data-buy-box-region="price"]', couponInput: 'input[name*=coupon], input[id*=coupon]', applyButton: 'button[name*=apply]' }, parsePrice: parsePriceGeneric, extractProduct: () => { const title = document.querySelector('h1')?.innerText.trim() || document.title; const image = document.querySelector('.wt-max-width')?.src || document.querySelector('img')?.src; const priceText = document.querySelector('.wt-text-title-03, [data-buy-box-region="price"]')?.innerText; return { id: (location.pathname.match(/\/listing\/(\d+)/)||[])[1] || null, title, price: parsePriceGeneric(priceText) || parsePriceFromMeta(), image, url: location.href }; } },
  // Generic catch-all (matches any host) - keep last
  { domains: ['*'], selectors: { price: '#price, .price, [itemprop=price], .product-price, span.price, div.price', couponInput: 'input[name*=coupon], input[name*=promo], input[name*=code], input[id*=coupon], input[id*=promo], input[id*=code], input[placeholder*=coupon], input[placeholder*=promo], input[placeholder*=code], input[placeholder*="enter"], input[placeholder*="Enter"]', applyButton: 'button[name*=apply], button[id*=apply], input[type=submit][value*=apply], input[type=submit][value*=submit]', successMessage: '.success, .promo-applied, .coupon-applied, .discount-applied, [class*=success], [class*=applied], [id*=success], [id*=applied]' }, parsePrice: parsePriceGeneric, extractProduct: () => {
    const title = document.querySelector('h1')?.innerText?.trim() || document.title;
    const idMatch = window.location.pathname.match(/\/([A-Z0-9\-]{6,})/i);
    const id = idMatch ? idMatch[1] : null;
    const priceText = document.querySelector('#price, .price, [itemprop=price]')?.innerText || document.querySelector('meta[itemprop=price]')?.getAttribute('content');
    const price = parsePriceGeneric(priceText) || parsePriceFromMeta();
    const image = document.querySelector('img')?.src || null;
    return { id, title, price, image, url: location.href };
  } }
];

function getSiteConfig(domain) {
  // Exact match first
  let cfg = siteConfigs.find(c => c.domains.includes(domain));
  if (cfg) return cfg;
  // Try endsWith for subdomains (e.g., smile.amazon.com)
  cfg = siteConfigs.find(c => c.domains.some(d => d !== '*' && (domain === d || domain.endsWith('.' + d))));
  if (cfg) return cfg;
  // Fallback to catch-all
  return siteConfigs.find(c => c.domains.includes('*')) || null;
}

(async function() {
  // 1. Detect domain and page type
  const domain = window.location.hostname;
  const isCartPage = /cart|checkout|basket/i.test(window.location.pathname);

  // 2. Fetch coupons for this site
  let coupons = [];
  try {
    coupons = await fetchCoupons(domain);
  } catch (e) {
    console.log('No coupons found or error fetching coupons:', e);
  }

  // site config for per-site selectors/parsers
  const siteCfg = getSiteConfig(domain);

  // If site not yet in host permissions (dynamic), request it once (non-blocking)
  // Dynamic permission request (non-blocking, only if not already granted and not in base list)
  try {
    if (!siteCfg) {
      const pattern = `${location.protocol}//*.${domain}/*`;
      chrome.runtime.sendMessage({ type: 'REQUEST_HOST_PERMISSION', originPattern: pattern }, () => {});
    }
  } catch {}

  // 3. If on cart/checkout, try all coupons
  if (isCartPage && coupons.length > 0) {
    // Example: Find coupon input and apply button (site-specific selectors needed)
  const couponInput = siteCfg?.selectors?.couponInput ? document.querySelector(siteCfg.selectors.couponInput) : document.querySelector('input[name*=coupon], input[id*=coupon]');
  const applyBtn = siteCfg?.selectors?.applyButton ? document.querySelector(siteCfg.selectors.applyButton) : document.querySelector('button[name*=apply], button[id*=apply]');
    if (couponInput && applyBtn) {
      // Optional: Observe DOM for feedback (site-specific)
      let bestCoupon = null;
      let maxDiscount = 0;
      // TODO: Customize selectors and discount extraction per site
      const observer = new MutationObserver(() => {
        // Example: Check for discount message or price update
        // let discount = ...
        // if (discount > maxDiscount) { maxDiscount = discount; bestCoupon = ... }
      });
      observer.observe(document.body, { childList: true, subtree: true });
      for (const coupon of coupons) {
        const code = coupon.code || coupon.couponTtile || coupon.couponText; // adapt to backend field names
        couponInput.value = code || '';
        applyBtn.click();
        await new Promise(r => setTimeout(r, 2000));
        // Optionally, check if discount applied and report best coupon
      }
      observer.disconnect();
      // TODO: Show best coupon to user
    }
  }

  // 4. Listen for the user entering a NEW coupon code. Save it to our database only
  // when there is evidence it worked: the total dropped, or a success message appeared.
  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (form && form.querySelector('input[name*=coupon], input[id*=coupon]')) {
      const input = form.querySelector('input[name*=coupon], input[id*=coupon]');
      const code = (input.value || '').trim();
      if (!code) return;
      // Skip codes we already know for this site.
      const known = coupons.some(c => (c.code || c.couponTtile || c.couponTitle || c.couponText) === code);
      if (known) return;

      const priceSel = siteCfg?.selectors?.price;
      const before = priceSel ? parsePriceGeneric(document.querySelector(priceSel)?.innerText) : null;

      setTimeout(async () => {
        let worked = false;
        if (priceSel && before != null) {
          const after = parsePriceGeneric(document.querySelector(priceSel)?.innerText);
          if (after != null && after < before) worked = true;
        }
        if (!worked) {
          const successSel = siteCfg?.selectors?.successMessage ||
            '.success, .promo-applied, .coupon-applied, .discount-applied, [class*=success], [class*=applied]';
          const msgEl = document.querySelector(successSel);
          if (msgEl && /applied|success|accepted/i.test(msgEl.innerText || '')) worked = true;
        }
        if (worked) {
          await saveCoupon(domain, code, 'User submitted — verified working');
        }
      }, 3000);
    }
  }, true);

  // 5. Expose product info for watchlist, price history, and comparison
  // TODO: Extract userId and product info from site or extension storage
  window.couponExtension = {
    addToWatchlist: async (product) => addToWatchlist('USER_ID', product),
    getPriceHistory: async (productId) => getPriceHistory(productId),
    comparePrices: async (productId) => comparePrices(productId),
    trackAffiliate: async (productUrl) => trackAffiliate(domain, productUrl)
  };

  // Reusable coupon-application routine. Tries each coupon sequentially, measures the
  // best realized discount, and returns { code, discountAbs, discountPct } or null.
  async function applyAllCoupons() {
    console.log('Extension: Starting coupon application on', window.location.href);
    const inputSel = siteCfg?.selectors?.couponInput || 'input[name*=coupon], input[name*=promo], input[name*=code], input[id*=coupon], input[id*=promo], input[id*=code], input[placeholder*=coupon], input[placeholder*=promo], input[placeholder*=code], input[placeholder*="enter"], input[placeholder*="Enter"]';
    const btnSel = siteCfg?.selectors?.applyButton || 'button[name*=apply], button[id*=apply], input[type=submit][value*=apply], input[type=submit][value*=submit]';
    const priceSel = siteCfg?.selectors?.price;
    let couponInput = document.querySelector(inputSel);

    // Fallback: search inputs by placeholder text
    if (!couponInput) {
      const allInputs = document.querySelectorAll('input[type="text"], input[type=""], input:not([type])');
      for (const input of allInputs) {
        const placeholder = (input.placeholder || '').toLowerCase();
        if (placeholder.includes('code') || placeholder.includes('coupon') || placeholder.includes('promo') || placeholder.includes('enter')) {
          couponInput = input;
          break;
        }
      }
    }
    // Fallback: search inputs near coupon-related text
    if (!couponInput) couponInput = findCouponInputByContext();

    let applyBtn = document.querySelector(btnSel);
    if (!applyBtn) {
      applyBtn = findElementByText('button', 'apply') ||
                 findElementByText('button', 'submit') ||
                 findElementByText('button', 'redeem') ||
                 findElementByText('button', 'add') ||
                 findElementByText('input[type=submit]', 'apply') ||
                 findElementByText('input[type=submit]', 'submit');
    }
    if (!couponInput || !applyBtn) {
      console.log('Extension: Missing coupon input or apply button, cannot apply coupons');
      return null;
    }

    let baseline = null;
    if (priceSel && siteCfg.parsePrice) {
      const baseText = document.querySelector(priceSel)?.innerText;
      baseline = siteCfg.parsePrice(baseText);
    }
    let best = null; let maxDiscountAbs = 0;
    for (const raw of coupons) {
      const code = raw.code || raw.couponTtile || raw.couponTitle || raw.couponText;
      couponInput.value = code || '';
      applyBtn.click();
      await new Promise(r => setTimeout(r, 2000));
      let worked = false; let discountPct = 0; let discountAbs = 0;
      if (priceSel && siteCfg.parsePrice) {
        const afterText = document.querySelector(priceSel)?.innerText;
        const afterVal = siteCfg.parsePrice(afterText);
        if (baseline && afterVal && afterVal < baseline) {
          worked = true;
          discountAbs = baseline - afterVal;
          discountPct = Math.round((discountAbs / baseline) * 100);
          baseline = afterVal;
        }
      }
      if (!worked && siteCfg?.selectors?.successMessage) {
        const msgEl = document.querySelector(siteCfg.selectors.successMessage);
        if (msgEl && msgEl.innerText.toLowerCase().includes('applied')) worked = true;
      }
      if (worked && discountAbs > maxDiscountAbs) {
        maxDiscountAbs = discountAbs;
        best = { code, discountAbs, discountPct };
      }
    }
    console.log('Extension: Best coupon found:', best);
    return best;
  }

  // Extract cart items (name/price only) for the gesture engine + free-gift upload.
  function extractCartItems() {
    const nodes = document.querySelectorAll('[data-name][data-price], .cart-item, [class*="cart-item"], [data-testid*="cart-item"]');
    const items = [];
    nodes.forEach(n => {
      const name = (n.getAttribute('data-name')
        || n.querySelector('[class*=title],[class*=name]')?.innerText
        || n.innerText || '').slice(0, 120).trim();
      const price = parsePriceGeneric(n.getAttribute('data-price') || n.innerText);
      if (name && price != null) items.push({ name, price, currency: 'USD' });
    });
    return items;
  }

  // Overlay flow: shown only on affiliate merchants at a cart page. Injection is gated by
  // the one-gesture engine (click + realized benefit; never on X; cleared on cart change).
  async function initOverlayFlow() {
    const CE = window.__CE || {};
    if (!CE.GestureEngine || !CE.Overlay || !CE.points || !CE.i18n) return;
    if (!isCartPage || !coupons.length) return;

    const locale = CE.i18n.pickLocale(navigator.language);

    let affData = { hasAffiliate: false, rate: 0, affiliateLink: null };
    try {
      const affRes = await apiJson(`${API_BASE}/couponextension/merchant-affiliate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain })
      });
      affData = affRes.data || affRes;
    } catch {}
    if (!affData.hasAffiliate) return; // window opens only where we earn commissions

    let count = 0;
    try {
      const cntRes = await apiJson(`${API_BASE}/couponextension/coupon-count`);
      count = (cntRes.data || cntRes).count || 0;
    } catch {}

    const cartItems = extractCartItems();
    const cartTotal = cartItems.reduce((s, i) => s + (i.price || 0), 0);
    const rate = affData.rate || 0;
    const estimate = CE.points.estimateEarn({ cartTotal, rate, activationReward: 5 });
    const storedEmail = await new Promise(r => chrome.storage.local.get(['userEmail'], v => r(v.userEmail)));
    const hasEmail = !!storedEmail;

    // Real points balance + "free stuff you have enough points for" (best-effort; needs login).
    const authToken = await new Promise(r => chrome.storage.local.get(['authToken'], v => r(v.authToken)));
    let pointsBalance = 0; let eligibleItems = [];
    if (authToken) {
      try {
        const rw = await apiJson(`${API_BASE}/couponextension/rewards`, { headers: { Authorization: `Bearer ${authToken}` } });
        pointsBalance = (rw.data && rw.data.balance) || 0;
      } catch {}
      try {
        const el = await apiJson(`${API_BASE}/freegift/eligible`, { headers: { Authorization: `Bearer ${authToken}` } });
        eligibleItems = (el.data && el.data.eligible) || [];
      } catch {}
    }

    const engine = new CE.GestureEngine({
      onInject: () => {
        chrome.runtime.sendMessage({ type: 'AFFILIATE_INJECT', domain, affiliateUrl: affData.affiliateLink });
      }
    });

    let handle = null;
    function show() {
      engine.show({ merchant: domain, cartItems });
      handle = CE.Overlay.render(document.body, {
        locale, count, brand: 'CouponSaver', rate, estimate, hasEmail, pointsBalance, eligibleItems,
        logoUrl: chrome.runtime.getURL('icons/icon128.png'),
        callbacks: {
          onClose: () => { engine.close(); if (handle) handle.destroy(); },
          onEmailSubmit: (email) => { try { chrome.storage.local.set({ userEmail: email }); } catch {} },
          onApply: async () => {
            engine.clickApply();
            // Upload cart items (name/price/currency/timestamp only)
            try {
              await apiJson(`${API_BASE}/couponextension/cart-upload`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ items: cartItems, email: storedEmail || undefined })
              });
            } catch {}
            const best = await applyAllCoupons();
            engine.benefitRealized({ applied: !!best, discount: best?.discountAbs || 0 });
            // Show the outcome: savings + points earned, or "best price guaranteed" (spec).
            if (handle && handle.showResult) handle.showResult(best, best ? estimate.points : null);
            else if (handle) handle.destroy();
          }
        }
      });
    }
    show();

    // Clear activation when the cart or store changes ("one gesture = one injection"),
    // and REOPEN the window on a cart change while coupons exist (spec: "this window
    // will reopen if a coupon is found") — injection still requires a fresh click.
    const overlayVisible = () => !!document.getElementById('coupon-ext-host');
    let reopenTimer = null;
    const obs = new MutationObserver((mutations) => {
      // Ignore mutations caused solely by our own overlay mounting/unmounting.
      const external = mutations.some(m =>
        ![...m.addedNodes, ...m.removedNodes].every(n => n.id === 'coupon-ext-host'));
      if (!external) return;
      const now = extractCartItems();
      engine.updateCart({ merchant: domain, cartItems: now });
      if (engine.state === 'IDLE' && !overlayVisible() && now.length) {
        clearTimeout(reopenTimer);
        reopenTimer = setTimeout(() => {
          if (engine.state === 'IDLE' && !overlayVisible()) show();
        }, 1500);
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }
  initOverlayFlow();

  // 6. Listen for messages from popup
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'GET_COUPONS') {
      sendResponse({ coupons });
    }
    if (msg.type === 'PING') {
      sendResponse({ ok: true });
    }
    if (msg.type === 'GET_BEST_COUPON') {
      // TODO: Return best coupon if available
      sendResponse({ bestCoupon: null });
    }
    if (msg.type === 'GET_PRODUCT_INFO') {
      try {
        let product = null;
        if (siteCfg && typeof siteCfg.extractProduct === 'function') {
          product = siteCfg.extractProduct();
        } else {
          // Generic fallback: try to find a product title and price
          const title = document.querySelector('h1')?.innerText?.trim() || document.title;
          const idMatch = window.location.pathname.match(/\/([A-Z0-9]{6,})/i);
          const id = idMatch ? idMatch[1] : null;
          const priceText = document.querySelector('#price, .price, [itemprop=price]')?.innerText;
          const price = siteCfg && siteCfg.parsePrice ? siteCfg.parsePrice(priceText) : null;
          const image = document.querySelector('img')?.src || null;
          product = { id, title, price, image, url: window.location.href };
        }
        sendResponse({ product });
      } catch (err) {
        sendResponse({ product: null });
      }
    }
    if (msg.type === 'APPLY_COUPONS') {
      applyAllCoupons().then(best => sendResponse({ best })).catch(() => sendResponse({ best: null }));
      return true;
    }
    // Add more message handlers as needed
    return true; // async
  });
})();

// Note: For production, selectors and logic must be customized per site.
