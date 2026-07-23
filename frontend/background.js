// background.js - service worker

const API_BASE = 'http://localhost:5000/api/v1';
let watchlistCache = [];

async function fetchJSON(url, opts = {}) {
  const res = await fetch(url, opts);
  if (!res.ok) throw new Error('Request failed');
  return res.json();
}

chrome.runtime.onInstalled.addListener(() => {
  console.log('Coupon Extension installed.');
  chrome.alarms.create('watchlist_check', { periodInMinutes: 15 });
});

// Alarm: poll backend for watchlist price changes
chrome.alarms.onAlarm.addListener(async alarm => {
  if (alarm.name !== 'watchlist_check') return;
  try {
    // Fetch watchlist (placeholder endpoint assumption)
    const watchlistRes = await fetch(`${API_BASE}/couponextension/user-watchlist`, { credentials: 'include' });
    if (!watchlistRes.ok) throw new Error('watchlist fetch failed');
    const wlJson = await watchlistRes.json();
    const watchlist = wlJson.data || [];

    for (const item of watchlist) {
      const url = item.productUrl || item.url;
      if (!url) continue;
      // fetch product detail for latest price
      const detailRes = await fetch(`${API_BASE}/couponextension/get-product-details`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ productUrl: url })
      });
      if (!detailRes.ok) continue;
      const detailJson = await detailRes.json();
      const currentPrice = detailJson.data?.product?.currentPrice || detailJson.data?.product?.price;
      if (currentPrice == null) continue;

      const prev = watchlistCache.find(p => p.url === url);
      if (prev && prev.price > currentPrice) {
        const drop = (prev.price - currentPrice).toFixed(2);
        notify(`price_drop_${url}`, 'Price Dropped', `Item now ${currentPrice} (down ${drop})`);
      }
      // update cache
      const existingIndex = watchlistCache.findIndex(p => p.url === url);
      if (existingIndex >= 0) watchlistCache[existingIndex].price = currentPrice; else watchlistCache.push({ url, price: currentPrice });
    }
  } catch (e) {
    console.warn('Watchlist check failed', e);
  }
});

// Notifications helper
function notify(id, title, message) {
  chrome.notifications?.create(id, {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title,
    message
  });
}

// Affiliate redirect message: { type: 'AFFILIATE_REDIRECT', url, affiliateUrl }
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'GREET') {
    sendResponse({ text: 'Hello from background!' });
  }
  if (msg.type === 'AFFILIATE_REDIRECT' && msg.affiliateUrl) {
    chrome.tabs.update(sender.tab.id, { url: msg.affiliateUrl });
    sendResponse({ ok: true });
  }
  // Gated affiliate injection. The content script's one-gesture engine guarantees this
  // message is sent ONLY after a user click AND a realized benefit — never on close (X),
  // never without a benefit, at most once per activation. Do not fire a cookie/redirect
  // from anywhere else.
  if (msg.type === 'AFFILIATE_INJECT' && msg.affiliateUrl) {
    fetch(`${API_BASE}/couponextension/affiliate/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ domain: msg.domain, affiliateUrl: msg.affiliateUrl })
    }).catch(() => {});
    if (sender.tab && sender.tab.id) {
      chrome.tabs.update(sender.tab.id, { url: msg.affiliateUrl });
    }
    sendResponse({ ok: true });
    return true;
  }
  if (msg.type === 'REQUEST_HOST_PERMISSION' && msg.originPattern) {
    chrome.permissions.request({ origins: [msg.originPattern] }, granted => {
      sendResponse({ granted });
    });
    return true; // async
  }
  return true;
});

// Context menu (optional future)
// chrome.contextMenus.create({ id: 'add_to_watchlist', title: 'Add to Watchlist', contexts: ['page'] });
