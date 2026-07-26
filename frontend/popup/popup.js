
// Helper to get the current active tab
import { addToWatchlist, getPriceHistory, comparePrices, getRewards, redeemRewards, getReferralLinks, fetchCoupons, fetchWatchlist, setAuthToken, trackAffiliate, addReferralLink, saveCoupon, getProfile, updateProfile, changePassword, updateProductPrice, addNewWebsite, addNewProduct, removeReferralLink, removeProductFromWatchlistCE } from '../utils/api.js';

const API_BASE = 'http://localhost:5000/api/v1';

// ---- i18n + points helpers (from classic scripts loaded before this module) ----
const CE = (typeof window !== 'undefined' && window.__CE) || {};
const LOCALE = CE.i18n ? CE.i18n.pickLocale(navigator.language) : 'en';
const t = (key, vars) => (CE.i18n ? CE.i18n.t(key, LOCALE, vars) : key);
// Every points display must include dollar equivalence (1 pt = $0.01).
const fmtPts = (p) => (CE.points ? CE.points.formatPoints(p) : `${p} points ($${((Number(p)||0)/100).toFixed(2)})`);

// Localize all static labels marked with data-i18n (switches to the user's language).
function localizeStatic() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    if (el.children.length > 0) return; // never wipe structured content (e.g. icon buttons)
    const key = el.getAttribute('data-i18n');
    const s = t(key);
    if (s && s !== key) el.textContent = s;
  });
  const redeemBtn = document.getElementById('redeem-rewards');
  if (redeemBtn) redeemBtn.textContent = `${t('redeemBtn')} 10 points ($0.10)`;
}

async function authFetch(path, opts={}) {
  const token = await new Promise(r=>chrome.storage.local.get(['authToken'],v=>r(v.authToken)));
  const headers = { 'Content-Type': 'application/json', ...(opts.headers||{}) };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
  return res;
}

async function restoreAuth() {
  const data = await new Promise(r=>chrome.storage.local.get(['authToken','userEmail','userId'],v=>r(v)));
  if (data.authToken) {
    setAuthToken(data.authToken);
    document.getElementById('logged-out').style.display='none';
    document.getElementById('logged-in').style.display='block';
    document.getElementById('user-email').textContent=data.userEmail||'';
  enableAppTabs();
  switchTab('coupons-tab'); // land on the useful screen, not the account screen
    // If userId missing (e.g., extension reinstalled) try to recover it from JWT payload
    if (!data.userId) {
      try {
        const token = data.authToken;
        const parts = token.split('.');
        if (parts.length >= 2) {
          const payload = JSON.parse(atob(parts[1].replace(/-/g,'+').replace(/_/g,'/')));
          const uid = payload.id || payload._id || (payload.user && (payload.user.id || payload.user._id));
          if (uid) {
            await new Promise(r=>chrome.storage.local.set({ userId: uid }, r));
          }
        }
      } catch (e) { /* ignore decode errors */ }
    }
  }
}

async function login(email, password) {
  const res = await fetch(`${API_BASE}/auth/login`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ email, password }) });
  if(!res.ok) throw new Error('Login failed');
  const json = await res.json();
  const token = json.data?.accessToken || json.accessToken || json.token;
  const userId = json.data?.userInfo?._id || json.userInfo?._id;
  if (!token) throw new Error('No token');
  await new Promise(r=>chrome.storage.local.set({ authToken: token, userEmail: email, userId }, r));
  setAuthToken(token);
  document.getElementById('logged-out').style.display='none';
  document.getElementById('logged-in').style.display='block';
  document.getElementById('user-email').textContent=email;
  enableAppTabs();
  switchTab('coupons-tab');
}

async function logout() {
  await new Promise(r=>chrome.storage.local.remove(['authToken','userEmail','userId'], r));
  setAuthToken(null);
  document.getElementById('logged-in').style.display='none';
  document.getElementById('logged-out').style.display='block';
  disableAppTabs();
}

function enableAppTabs() {
  document.getElementById('coupons-tab-btn').disabled=false;
  document.getElementById('rewards-tab-btn').disabled=false;
  document.getElementById('profile-tab-btn').disabled=false;
  document.getElementById('tabs').classList.remove('hidden-tabs');
  const acct = document.getElementById('open-account');
  if (acct) acct.style.display = '';
}
function disableAppTabs() {
  document.getElementById('coupons-tab-btn').disabled=true;
  document.getElementById('rewards-tab-btn').disabled=true;
  document.getElementById('profile-tab-btn').disabled=true;
  // Logged out: hide the tab bar entirely — the auth card is the whole screen.
  document.getElementById('tabs').classList.add('hidden-tabs');
  const acct = document.getElementById('open-account');
  if (acct) acct.style.display = 'none';
  switchTab('auth-tab');
}

// Log in / Sign up mode toggle (only one form visible at a time).
// The design nests both field groups inside one <form id="login-form">:
// we toggle #login-fields vs #signup-fields.
function setAuthMode(mode) {
  const login = document.getElementById('login-fields') || document.getElementById('login-form');
  const signup = document.getElementById('signup-fields');
  const mLogin = document.getElementById('mode-login');
  const mSignup = document.getElementById('mode-signup');
  if (!login || !signup) return;
  const isLogin = mode === 'login';
  login.style.display = isLogin ? '' : 'none';
  signup.style.display = isLogin ? 'none' : '';
  mLogin.classList.toggle('active', isLogin);
  mSignup.classList.toggle('active', !isLogin);
}
function switchTab(id) {
  document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
  document.querySelectorAll('.tab-panel').forEach(p=>p.style.display='none');
  const btn = document.querySelector(`.tab-btn[data-tab="${id}"]`);
  if(btn) btn.classList.add('active');
  document.getElementById(id).style.display='block';
  // When switching to the coupons tab, refresh dynamic data so UI reflects latest state
  if (id === 'coupons-tab') {
    // load watchlist, referral links and coupons for current tab
    try { loadWatchlist(); } catch {};
    try { loadReferralLinks(); } catch {};
    try { fetchAndDisplayCouponsForTab(); } catch {};
    try { loadRewards(); } catch {};
  }
  if (id === 'profile-tab') {
    // Load profile when switching to profile tab
    try { document.getElementById('load-profile').click(); } catch {};
  }
}

// Ensure content script is injected & host permission granted for current tab
async function ensureContentScript(tab) {
  try {
    if (!tab || !tab.url) return false;
    const urlObj = new URL(tab.url);
    // Content scripts and host permissions only apply to real web pages —
    // never chrome://, chrome-extension://, edge://, file://, about:, etc.
    if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') return false;
    const hostParts = urlObj.hostname.split('.');
    const etld1 = hostParts.slice(-2).join('.');
    const wildcardPattern = `*://*.${etld1}/*`;
    const originPattern = `${urlObj.origin}/*`;
    // Check if we already have permission
    let hasPerm = await new Promise(r => chrome.permissions.contains({ origins: [originPattern] }, r));
    if (!hasPerm) {
      hasPerm = await new Promise(r => chrome.permissions.contains({ origins: [wildcardPattern] }, r));
    }
    if (!hasPerm) {
      let granted = await new Promise(r => chrome.permissions.request({ origins: [originPattern] }, r));
      if (!granted) {
        granted = await new Promise(r => chrome.permissions.request({ origins: [wildcardPattern] }, r));
      }
      if (!granted) return false;
    }
    // Try sending a ping message to see if content script present
    const ping = () => new Promise(resolve => {
      let finished = false;
      try {
        chrome.tabs.sendMessage(tab.id, { type: 'PING' }, () => {
          const ok = !chrome.runtime.lastError;
            finished = true;
          resolve(ok);
        });
        setTimeout(() => { if (!finished) resolve(false); }, 600);
      } catch { resolve(false); }
    });
    if (await ping()) return true;
    // Inject content script dynamically (attempt 1)
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    // Wait briefly then ping again
    await new Promise(r=>setTimeout(r,300));
    if (await ping()) return true;
    // Final fallback: inject inline loader that adds module type script (handles ESM)
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => {
      if (document.getElementById('__coupon_ext_loader')) return;
      const s = document.createElement('script');
      s.id='__coupon_ext_loader';
      s.type='module';
      s.src=chrome.runtime.getURL('content.js');
      document.documentElement.appendChild(s);
    }});
    await new Promise(r=>setTimeout(r,400));
    return await ping();
  } catch (e) {
    console.warn('ensureContentScript failed', e);
    return false;
  }
}

function getCurrentTab() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      resolve(tabs[0]);
    });
  });
}

// Display coupons in the popup
function displayCoupons(coupons) {
  const couponList = document.getElementById('coupon-list');
  couponList.innerHTML = '';
  const pill = document.getElementById('coupon-count-pill');
  if (pill) pill.textContent = `${(coupons || []).length} found`;
  if (!coupons || coupons.length === 0) {
    document.getElementById('status').textContent = 'No coupons found.';
    return;
  }
  document.getElementById('status').textContent = '';
  coupons.forEach(coupon => {
    const li = document.createElement('li');
    // Support multiple possible field names returned by backend or legacy code
    const title = coupon.couponTitle || coupon.couponTtile || coupon.code || coupon.title || 'Untitled';
    const desc = coupon.couponText || coupon.description || coupon.text || '';
    li.innerHTML = `<strong>${title}</strong><span>${desc}</span>`;
    couponList.appendChild(li);
  });
}

// Fetch coupons for the active tab's domain and render them in the popup
async function fetchAndDisplayCouponsForTab() {
  try {
    const tab = await getCurrentTab();
    if (!tab || !tab.url) return;
    const urlObj = new URL(tab.url);
    if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') return; // not a store page
    const domain = urlObj.hostname;
    const coupons = await fetchCoupons(domain).catch(()=>[]);
    displayCoupons(coupons || []);
  } catch (e) {
    // ignore
  }
}

// Fetch coupons from content script
async function fetchCouponsFromContentScript() {
  const status = document.getElementById('status');
  status.textContent = 'Loading...';
  try {
    const tab = await getCurrentTab();
  const ok = await ensureContentScript(tab);
  if (!ok) { status.textContent = 'Permission denied or unsupported page.'; return; }
    chrome.tabs.sendMessage(tab.id, { type: 'GET_COUPONS' }, (response) => {
      if (chrome.runtime.lastError) {
        status.textContent = 'Extension not active on this page.';
        return;
      }
      if (!response || !response.coupons) {
        status.textContent = 'No coupons found.';
        return;
      }
      displayCoupons(response.coupons);
    });
  } catch (e) {
    status.textContent = 'Error fetching coupons.';
  }
}

// Price history sparkline: 2px line + soft area fill, min/max labels, muted date
// labels, DPR-sharp canvas, hover crosshair. Hidden entirely when there is no data
// (the card's "Nothing here yet" empty state shows instead of a blank grey box).
function drawPriceHistory(entries) {
  const canvas = document.getElementById('price-history-chart');
  if (!canvas) return;
  const data = (entries || [])
    .filter(e => e && Number.isFinite(Number(e.price)))
    .map(e => ({ t: e.timestamp ? new Date(e.timestamp) : null, price: Number(e.price) }));
  if (data.length < 2) { canvas.style.display = 'none'; return; }
  canvas.style.display = 'block';
  canvas._chartData = data;

  const render = (hoverIdx = -1) => {
    const dpr = window.devicePixelRatio || 1;
    const cw = canvas.clientWidth || 300;
    const ch = 120;
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cw, ch);

    const padL = 8, padR = 8, padT = 18, padB = 18;
    const plotW = cw - padL - padR, plotH = ch - padT - padB;
    const prices = data.map(d => d.price);
    let min = Math.min(...prices), max = Math.max(...prices);
    if (min === max) { min -= 1; max += 1; }
    const span = max - min;
    min -= span * 0.08; max += span * 0.08;
    const X = i => padL + (i / (data.length - 1)) * plotW;
    const Y = p => padT + (1 - (p - min) / (max - min)) * plotH;

    // recessive gridlines
    ctx.strokeStyle = '#eeedea';
    ctx.lineWidth = 1;
    [0.25, 0.5, 0.75].forEach(f => {
      const y = padT + f * plotH;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(cw - padR, y); ctx.stroke();
    });

    // area fill
    const grad = ctx.createLinearGradient(0, padT, 0, ch - padB);
    grad.addColorStop(0, 'rgba(229,50,45,0.14)');
    grad.addColorStop(1, 'rgba(229,50,45,0)');
    ctx.beginPath();
    data.forEach((d, i) => { const x = X(i), y = Y(d.price); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.lineTo(X(data.length - 1), ch - padB); ctx.lineTo(X(0), ch - padB); ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();

    // line
    ctx.beginPath();
    data.forEach((d, i) => { const x = X(i), y = Y(d.price); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.strokeStyle = '#e5322d'; ctx.lineWidth = 2;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();

    // endpoint dot (2px surface ring)
    const last = data.length - 1;
    ctx.beginPath(); ctx.arc(X(last), Y(data[last].price), 4, 0, Math.PI * 2);
    ctx.fillStyle = '#e5322d'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#fbfaf8'; ctx.stroke();

    // selective direct labels: min + max prices, text in ink tokens (not series color)
    const fmt = p => '$' + p.toFixed(2);
    const iMin = prices.indexOf(Math.min(...prices));
    const iMax = prices.indexOf(Math.max(...prices));
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillStyle = '#4a4f59';
    ctx.textAlign = iMax < data.length / 2 ? 'left' : 'right';
    ctx.fillText(fmt(prices[iMax]), Math.min(Math.max(X(iMax), padL + 2), cw - padR - 2), Y(prices[iMax]) - 6);
    ctx.textAlign = iMin < data.length / 2 ? 'left' : 'right';
    ctx.fillText(fmt(prices[iMin]), Math.min(Math.max(X(iMin), padL + 2), cw - padR - 2), Y(prices[iMin]) + 13);

    // muted first/last date labels
    const dFmt = d => d ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
    ctx.font = '500 9.5px system-ui, sans-serif';
    ctx.fillStyle = '#9a9fa9';
    ctx.textAlign = 'left'; ctx.fillText(dFmt(data[0].t), padL, ch - 5);
    ctx.textAlign = 'right'; ctx.fillText(dFmt(data[last].t), cw - padR, ch - 5);

    // hover crosshair + tooltip
    if (hoverIdx >= 0) {
      const hx = X(hoverIdx), hy = Y(data[hoverIdx].price);
      ctx.strokeStyle = 'rgba(22,24,29,.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(hx, padT); ctx.lineTo(hx, ch - padB); ctx.stroke();
      ctx.beginPath(); ctx.arc(hx, hy, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#e5322d'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
      const label = `${dFmt(data[hoverIdx].t)} · ${fmt(data[hoverIdx].price)}`;
      ctx.font = '600 10.5px system-ui, sans-serif';
      const tw = ctx.measureText(label).width + 14;
      const tx = Math.min(Math.max(hx - tw / 2, 2), cw - tw - 2);
      ctx.fillStyle = 'rgba(22,24,29,.92)';
      ctx.beginPath(); ctx.roundRect(tx, 2, tw, 18, 6); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      ctx.fillText(label, tx + tw / 2, 15);
    }
  };

  canvas._chartRender = render; // refreshed per dataset so hover never uses stale data
  render();
  if (!canvas._chartWired) {
    canvas._chartWired = true;
    canvas.addEventListener('mousemove', (ev) => {
      const d = canvas._chartData; if (!d || d.length < 2) return;
      const rect = canvas.getBoundingClientRect();
      const frac = (ev.clientX - rect.left - 8) / Math.max(1, rect.width - 16);
      const idx = Math.round(Math.min(1, Math.max(0, frac)) * (d.length - 1));
      canvas._chartRender(idx);
    });
    canvas.addEventListener('mouseleave', () => canvas._chartRender && canvas._chartRender());
  }
}

async function loadReferralLinks() {
  try {
    const links = await getReferralLinks();
    const ul = document.getElementById('referral-links');
    ul.innerHTML = '';
    if (!links || !links.length) {
      const li = document.createElement('li');
      li.textContent = '(no referral links configured)';
      li.style.color = '#666';
      ul.appendChild(li);
      return;
    }
    links.forEach(l => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = l.link || l.url || '#';
      a.textContent = l.title || l.link || 'Referral';
      a.target = '_blank';
      li.appendChild(a);
      const removeBtn = document.createElement('button');
      removeBtn.textContent = 'Remove';
      removeBtn.style.marginLeft = '10px';
      removeBtn.onclick = async () => {
        try {
          await removeReferralLink({ link: l.link });
          loadReferralLinks(); // Reload after remove
        } catch (e) {
          console.error('Failed to remove referral link', e);
        }
      };
      li.appendChild(removeBtn);
      ul.appendChild(li);
    });
  } catch {}
}

function showToast(msg, ms = 2500) {
  try {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.style.display = 'block';
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.style.display = 'none'; }, ms);
  } catch (e) {}
}

function setPending(el, isPending) {
  try {
    if (!el) return;
    el.disabled = !!isPending;
    if (isPending) el.dataset.prevText = el.textContent || '';
    if (isPending && el.tagName === 'BUTTON') el.textContent = 'Please wait...';
    if (!isPending && el.tagName === 'BUTTON' && el.dataset.prevText) el.textContent = el.dataset.prevText;
  } catch (e) {}
}

async function loadRewards() {
  try {
    const res = await authFetch('/couponextension/rewards', { method:'GET' });
  const bal = document.getElementById('rewards-balance');
  if (!res.ok) {
      // If not authorized show hint, otherwise show zero
      if (res.status === 401 || res.status === 403) {
        bal.textContent = 'Balance: (login to view)';
      } else {
        bal.textContent = fmtPts(0);
      }
      return;
    }
    const j = await res.json();
    // Debug server response
    try { console.debug('loadRewards: server response', j); } catch (e) {}
    // Coerce balance to a number to handle boolean/string edge-cases
    let balVal = 0;
    if (j && j.data && typeof j.data.balance !== 'undefined' && j.data.balance !== null) {
      const raw = j.data.balance;
      if (typeof raw === 'number') balVal = raw;
      else if (typeof raw === 'string') balVal = Number(raw) || 0;
      else if (typeof raw === 'boolean') balVal = raw ? 1 : 0;
      else balVal = 0;
    }
    // Hero balance: big points number, dollar equivalence in the money line (1 pt = $0.01).
    const usd = CE.points ? CE.points.pointsToDollars(balVal) : '$' + (balVal / 100).toFixed(2);
    bal.textContent = balVal.toLocaleString('en-US');
    const money = document.getElementById('rewards-money');
    if (money) money.textContent = `${usd} in rewards`;
    // Progress toward the 500-point ($5.00) redemption threshold.
    const goal = (CE.points && CE.points.REDEEM_THRESHOLD) || 500;
    const fill = document.getElementById('redeem-progress-fill');
    const label = document.getElementById('redeem-progress-label');
    if (fill && label) {
      const pct = Math.min(100, Math.round((balVal / goal) * 100));
      fill.style.width = pct + '%';
      label.textContent = balVal >= goal
        ? 'You can redeem free gifts now!'
        : `${balVal.toLocaleString('en-US')} / ${goal} points to your first free gift ($5.00)`;
    }
    const histDiv = document.getElementById('rewards-history');
    if (histDiv && j.data?.history) {
      histDiv.innerHTML = j.data.history.slice(-5).reverse().map(h => {
        const plus = h.points >= 0;
        const sign = plus ? '+' : '−';
        const hUsd = `$${(Math.abs(h.points) / 100).toFixed(2)}`;
        const date = new Date(h.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        return `<div class="hist-row">` +
          `<span class="hist-row__label">${h.reason}<em>${date}</em></span>` +
          `<strong class="${plus ? 'is-plus' : ''}">${sign}${Math.abs(h.points)} (${sign}${hUsd})</strong>` +
          `</div>`;
      }).join('');
    }
  } catch {}
}

async function loadWatchlist() {
  try {
    const store = await new Promise(r=>chrome.storage.local.get(['userId'], v=>r(v)));
    const uid = store.userId;
    if(!uid) {
      console.debug('loadWatchlist: no userId in storage', store);
      return;
    }
    // Use the api helper which returns structured data
    console.debug('loadWatchlist: fetching watchlist for user', uid);
    const data = await fetchWatchlist(uid);
  console.debug('loadWatchlist: fetched data', data);
  const listEl = document.getElementById('watchlist-list');
  listEl.innerHTML = '';
  // Support both: legacy { userWatchList } or direct { userWatchList: {...} } or old server returning { data: { userWatchList }}
  const payload = data?.data || data;
  const wl = payload?.userWatchList || payload?.userWatchList || {};
  const keys = Object.keys(wl || {});
    if (!keys.length) {
      const li = document.createElement('li'); li.textContent='(no items in watchlist)'; li.style.color='#666'; listEl.appendChild(li); return;
    }
    keys.forEach(k => {
      const p = wl[k];
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = p.productUrl; a.textContent = `${p.productTitle} - ${p.price||''} ${p.currency||''}`; a.target='_blank';
      a.addEventListener('click', async (e)=>{
        e.preventDefault();
        // track affiliate then open
        try { const redirect = await trackAffiliate(new URL(p.productUrl).hostname, p.productUrl); if (redirect?.data?.affiliateUrl) { chrome.tabs.create({ url: redirect.data.affiliateUrl }); return; } } catch{}
        chrome.tabs.create({ url: p.productUrl });
      });
      li.appendChild(a);
      const removeBtn = document.createElement('button');
      removeBtn.textContent = 'Remove';
      removeBtn.onclick = async () => {
        try {
          await removeProductFromWatchlistCE({ productUrl: p.productUrl, userid: uid });
          loadWatchlist(); // Reload after remove
        } catch (e) {
          console.error('Failed to remove from watchlist', e);
        }
      };
      li.appendChild(removeBtn);
      listEl.appendChild(li);
    });
  } catch {}
}

function initConsent() {
  const accepted = localStorage.getItem('coupon_ext_consent');
  if (!accepted) {
    document.getElementById('consent-container').style.display = 'block';
  }
  document.getElementById('consent-accept').onclick = () => {
    localStorage.setItem('coupon_ext_consent','yes');
    document.getElementById('consent-container').style.display = 'none';
  };
  document.getElementById('consent-decline').onclick = () => {
    localStorage.setItem('coupon_ext_consent','no');
    document.getElementById('consent-container').style.display = 'none';
  };
}

document.addEventListener('DOMContentLoaded', () => {
  localizeStatic();
  initConsent();
  // Auth screen: Log in / Sign up toggle (one form at a time)
  const mLogin = document.getElementById('mode-login');
  const mSignup = document.getElementById('mode-signup');
  if (mLogin) mLogin.addEventListener('click', () => setAuthMode('login'));
  if (mSignup) mSignup.addEventListener('click', () => setAuthMode('signup'));
  // Pressing Enter in the auth form submits the visible mode instead of reloading.
  const authForm = document.getElementById('login-form');
  if (authForm) authForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const signupVisible = document.getElementById('signup-fields')?.style.display !== 'none';
    document.getElementById(signupVisible ? 'signup-btn' : 'login-btn')?.click();
  });
  // App-bar avatar -> account screen (the design has 3 tabs; account lives here).
  const acctBtn = document.getElementById('open-account');
  if (acctBtn) acctBtn.addEventListener('click', () => switchTab('auth-tab'));
  // Restore auth then load user-specific data
  restoreAuth().then(() => {
  loadReferralLinks();
  loadRewards();
  loadWatchlist();
  // Load coupons for the active tab so newly submitted coupons are visible
  fetchAndDisplayCouponsForTab();
  });
  // Tabs
  document.querySelectorAll('.tab-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
      if(btn.disabled) return; switchTab(btn.dataset.tab);
    });
  });
  disableAppTabs();
  const privacyLink = document.getElementById('privacy-link');
  if (privacyLink) privacyLink.onclick = (e) => { e.preventDefault(); chrome.tabs.create({ url: chrome.runtime.getURL('privacy.html') }); };
  document.getElementById('fetch-coupons').onclick = fetchCouponsFromContentScript;
  document.getElementById('login-btn').onclick = async () => {
    const email = (document.getElementById('login-email').value||'').trim();
    const pass = document.getElementById('login-password').value;
    const status = document.getElementById('status');
    status.textContent='Logging in...';
    try { await login(email, pass); status.textContent='Logged in.'; loadRewards(); } catch(e){ status.textContent='Login failed'; }
  };
  document.getElementById('signup-btn').onclick = async () => {
    const status = document.getElementById('status');
    const first = document.getElementById('signup-first').value.trim();
    const last = document.getElementById('signup-last').value.trim();
    const email = document.getElementById('signup-email').value.trim();
    const pass = document.getElementById('signup-password').value;
    if(!first||!last||!email||!pass){ status.textContent='Fill all signup fields'; return; }
    status.textContent='Signing up...';
    try {
      const res = await fetch(`${API_BASE}/auth/sign-up`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ firstName:first, lastName:last, email, password: pass }) });
      if(!res.ok){ status.textContent='Signup failed'; return; }
      status.textContent='Signup success, logging in...';
      await login(email, pass);
  // After signup/login load user-specific data so the Coupons tab shows immediately
  try { await loadWatchlist(); } catch {};
  try { await loadReferralLinks(); } catch {};
  try { await fetchAndDisplayCouponsForTab(); } catch {};
  try { await loadRewards(); } catch {};
  status.textContent='Account created & logged in.';
    } catch { status.textContent='Signup error'; }
  };
  document.getElementById('logout-btn').onclick = async () => { await logout(); document.getElementById('status').textContent='Logged out.'; };
  
  document.getElementById('apply-coupons').onclick = async () => {
    const status = document.getElementById('status');
    status.textContent = 'Applying coupons...';
    try {
      const tab = await getCurrentTab();
  const ok = await ensureContentScript(tab);
  if (!ok) { status.textContent = 'Permission denied or unsupported page.'; return; }
      chrome.tabs.sendMessage(tab.id, { type: 'APPLY_COUPONS' }, (response) => {
        if (chrome.runtime.lastError) {
          status.textContent = 'Extension not active on this page.';
          return;
        }
        if (!response || !response.best) {
          // Spec: if no coupon works, show "best price guaranteed".
          status.textContent = '';
          document.getElementById('best-coupon-content').textContent = t('bestPriceGuaranteed');
          return;
        }
  const bestDiv = document.getElementById('best-coupon-content');
  const dPct = response.best.discountPct || response.best.discount || 0;
  const dAbs = response.best.discountAbs ? `−$${response.best.discountAbs.toFixed(2)}` : '';
  status.textContent = 'Done.';
  bestDiv.innerHTML = `<div class="best__code"></div>` +
    `<div class="best__meta"><span class="best__amount"></span><span class="best__desc"></span></div>`;
  bestDiv.querySelector('.best__code').textContent = response.best.code || '';
  bestDiv.querySelector('.best__amount').textContent = dAbs;
  bestDiv.querySelector('.best__desc').textContent = dPct ? `${dPct}% off · applied automatically` : 'applied automatically';
      });
    } catch (e) {
      document.getElementById('status').textContent = 'Error applying coupons.';
    }
  };
  document.getElementById('add-watchlist').onclick = async () => {
    const status = document.getElementById('status');
    status.textContent = 'Adding to watchlist...';
    try {
      const tab = await getCurrentTab();
  const ok = await ensureContentScript(tab);
  if (!ok) { status.textContent = 'Permission denied or unsupported page.'; return; }
      chrome.tabs.sendMessage(tab.id, { type: 'GET_PRODUCT_INFO' }, async (response) => {
        if (chrome.runtime.lastError || !response || !response.product) {
          status.textContent = 'No product info found on this page.';
          return;
        }
        try {
          const store = await new Promise(r=>chrome.storage.local.get(['userId'], v=>r(v)));
          const uid = store.userId;
          if(!uid){ status.textContent='Not logged in (user id missing).'; return; }
          await addToWatchlist(uid, { url: response.product.url, title: response.product.title, price: response.product.price, image: response.product.image });
          status.textContent = 'Added to watchlist.';
          // Refresh watchlist and rewards to reflect server-side persistence and earned points
          await loadWatchlist();
          await loadRewards();
        } catch(e){ status.textContent='Watchlist add failed'; }
      });
    } catch (e) {
      status.textContent = 'Error adding to watchlist.';
    }
  };
  document.getElementById('price-history').onclick = async () => {
    console.log('Price History button clicked');
    const status = document.getElementById('status');
    status.textContent = 'Fetching price history...';
    try {
      const tab = await getCurrentTab();
      console.log('Current tab:', tab);
      const ok = await ensureContentScript(tab);
      console.log('Content script ensured:', ok);
      if (!ok) { status.textContent = 'Permission denied or unsupported page.'; return; }
      chrome.tabs.sendMessage(tab.id, { type: 'GET_PRODUCT_INFO' }, async (response) => {
        console.log('GET_PRODUCT_INFO response:', response);
        if (chrome.runtime.lastError || !response || !response.product) {
          console.log('No product info or error');
          status.textContent = 'No product info found on this page.';
          return;
        }
        try {
          const raw = await getPriceHistory(response.product.url || response.product.id) || [];
          console.log('Raw price history:', raw);
          const normalized = (raw || []).map(r => {
            try {
              // r may be { price1: { price, timestamp } } or { timestamp, price } or { price }
              if (!r) return null;
              if (typeof r === 'object' && !Array.isArray(r)) {
                const vals = Object.values(r);
                // If shape is { priceN: { price, timestamp }}
                if (vals.length === 1 && typeof vals[0] === 'object' && ('price' in vals[0] || 'timestamp' in vals[0])) {
                  const v = vals[0];
                  const ts = v.timestamp || v.time || v.createdAt || null;
                  const price = v.price != null ? v.price : (v.value != null ? v.value : null);
                  return { timestamp: ts ? new Date(ts).toISOString() : new Date().toISOString(), price: Number(String(price).replace(/[^0-9.,-]/g,'').replace(/,/g,'')) };
                }
                // If shape is { timestamp, price }
                if ('price' in r || 'timestamp' in r) {
                  const ts = r.timestamp || r.time || r.createdAt || null;
                  const price = r.price != null ? r.price : (r.value != null ? r.value : null);
                  return { timestamp: ts ? new Date(ts).toISOString() : new Date().toISOString(), price: Number(String(price).replace(/[^0-9.,-]/g,'').replace(/,/g,'')) };
                }
                // Fallback: try to find a numeric value anywhere
                const num = Number(String(JSON.stringify(r)).replace(/[^0-9.,-]/g,'').replace(/,/g,''));
                if (Number.isFinite(num)) return { timestamp: new Date().toISOString(), price: num };
              }
              // Not object or not parsable
              return null;
            } catch (e) { return null; }
          }).filter(Boolean);

          status.textContent = `Got ${raw.length} price points (${normalized.length} numeric)`;

          const canvasEl = document.getElementById('price-history-chart');
          const list = document.getElementById('price-history-list');
          const mkRow = (label, value) => {
            const row = document.createElement('div');
            row.className = 'price-row';
            const s = document.createElement('span'); s.textContent = label;
            const v = document.createElement('strong'); v.textContent = value;
            row.appendChild(s); row.appendChild(v);
            return row;
          };
          if (list) list.innerHTML = '';
          if (normalized.length === 0) {
            // No numeric data: hide the canvas so the card's empty state shows.
            if (canvasEl) canvasEl.style.display = 'none';
          } else if (normalized.length < 2) {
            if (canvasEl) canvasEl.style.display = 'none';
            if (list) {
              const p = normalized[0];
              list.appendChild(mkRow(new Date(p.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), `$${p.price.toFixed(2)}`));
            }
          } else {
            drawPriceHistory(normalized);
            if (list) {
              const prices = normalized.map(n => n.price);
              const cur = prices[prices.length - 1];
              const lo = Math.min(...prices);
              const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
              list.appendChild(mkRow('Current', `$${cur.toFixed(2)}`));
              list.appendChild(mkRow('Average', `$${avg.toFixed(2)}`));
              const loRow = mkRow('Lowest', `$${lo.toFixed(2)}`);
              if (cur <= lo) loRow.querySelector('strong').classList.add('is-best');
              list.appendChild(loRow);
            }
          }
        } catch(e){ console.error('Price history fetch/parse error', e); status.textContent='Price history error'; }
      });
    } catch (e) {
      status.textContent = 'Error fetching price history.';
    }
  };
  document.getElementById('compare-prices').onclick = async () => {
    console.log('Compare Prices button clicked');
    const status = document.getElementById('status');
    status.textContent = 'Comparing prices...';
    try {
      const tab = await getCurrentTab();
      console.log('Current tab:', tab);
      const ok = await ensureContentScript(tab);
      console.log('Content script ensured:', ok);
      if (!ok) { status.textContent = 'Permission denied or unsupported page.'; return; }
      chrome.tabs.sendMessage(tab.id, { type: 'GET_PRODUCT_INFO' }, async (response) => {
        console.log('GET_PRODUCT_INFO response:', response);
        if (chrome.runtime.lastError || !response || !response.product) {
          console.log('No product info or error');
          status.textContent = 'No product info.';
          return;
        }
        try {
          const title = response.product.title || response.product.id || '';
          console.log('Product title:', title);
          if (!title) { status.textContent = 'No product title to search for.'; return; }
          const data = await comparePrices(title);
          console.log('Compare data:', data);
          const ul = document.getElementById('compare-list');
          ul.innerHTML = '';
          const vals = Object.values(data || {});
          if (!vals.length) { status.textContent = 'No comparable products found.'; return; }
          const cheapest = Math.min(...vals.map(v => Number(v.price) || Infinity));
          vals.forEach(entry => {
            const row = document.createElement('div');
            row.className = 'price-row';
            const site = document.createElement('span');
            site.textContent = entry.webUrl || '';
            const price = document.createElement('strong');
            price.textContent = `${entry.price} ${entry.currency || ''}`.trim();
            if (Number(entry.price) === cheapest) price.classList.add('is-best');
            row.appendChild(site);
            row.appendChild(price);
            ul.appendChild(row);
          });
          status.textContent = 'Comparison complete';
        } catch(e){ console.error('compare error', e); status.textContent='Compare failed'; }
      });
    } catch {
      status.textContent = 'Compare error';
    }
  };
  // Coupon / referral quick-submit handlers
  // Add referral link button
  const addReferralBtn = document.getElementById('add-referral-btn');
  if (addReferralBtn) addReferralBtn.onclick = async () => {
    const status = document.getElementById('status');
    const title = (document.getElementById('referral-title').value||'').trim();
    const url = (document.getElementById('referral-url').value||'').trim();
    if (!url) { status.textContent = 'Enter a referral URL to add.'; return; }
    const btn = addReferralBtn;
    try {
      setPending(btn, true);
      status.textContent = 'Adding referral...';
      const res = await addReferralLink({ title: title || undefined, link: url });
      status.textContent = res.message || 'Referral link added';
      showToast('Referral link added');
      // clear inputs on success
      document.getElementById('referral-title').value = '';
      document.getElementById('referral-url').value = '';
      // reload referral links
      await loadReferralLinks();
    } catch (e) {
      status.textContent = 'Failed to add referral link.';
      showToast('Failed to add referral link');
    } finally {
      setPending(addReferralBtn, false);
    }
  };
  // Quick-create coupon form (small inline) — create coupon for current domain
  const couponFormContainer = document.createElement('div');
  couponFormContainer.style.marginTop = '8px';
  couponFormContainer.innerHTML = `
    <input id="quick-coupon-code" placeholder="Coupon code" style="width:100%;margin-bottom:6px;" />
    <input id="quick-coupon-desc" placeholder="Description (optional)" style="width:100%;margin-bottom:6px;" />
    <button id="quick-add-coupon" style="width:100%;">Submit Coupon</button>
  `;
  const refContainer = document.getElementById('referral-links-container');
  if (refContainer) refContainer.appendChild(couponFormContainer);
  const quickAddBtn = document.getElementById('quick-add-coupon');
  if (quickAddBtn) quickAddBtn.onclick = async () => {
    const status = document.getElementById('status');
    const btn = quickAddBtn;
    try {
      const code = (document.getElementById('quick-coupon-code').value||'').trim();
      const desc = (document.getElementById('quick-coupon-desc').value||'').trim();
      if (!code) { status.textContent = 'Enter a coupon code.'; return; }
      setPending(btn, true);
      status.textContent = 'Submitting coupon...';
  // Try to infer current domain from active tab (web pages only)
  const tab = await getCurrentTab();
  const tabUrl = tab && tab.url ? new URL(tab.url) : null;
  if (!tabUrl || (tabUrl.protocol !== 'http:' && tabUrl.protocol !== 'https:')) {
    status.textContent = 'Open a store page first, then submit the coupon.';
    setPending(btn, false);
    return;
  }
  const domain = tabUrl.hostname;
  // Try a few domain variants to ensure the WebsiteModel record exists or is created
  const variants = [domain];
  if (!domain.startsWith('www.')) variants.push('www.' + domain);
  if (domain.startsWith('www.')) variants.push(domain.replace(/^www\./, ''));
  let created = false;
  for (const d of variants) {
    try {
      const resC = await fetchCoupons(d);
      // backend auto-creates placeholder if missing; consider success if a response returned
      if (resC !== null) { created = true; break; }
    } catch (e) { /* try next */ }
  }
  if (!created) {
    // Still try the original domain once more — backend will return Website not found only if it insists
  }
  const res = await saveCoupon(domain, code, desc || code);
      status.textContent = res.message || 'Coupon submitted';
      showToast('Coupon submitted');
      // Refresh the coupon list for this domain so the user sees the new coupon
      try {
        const coupons = await fetchCoupons(domain);
        displayCoupons(coupons || []);
      } catch (e) {
        // ignore display errors
      }
      // clear inputs
      document.getElementById('quick-coupon-code').value = '';
      document.getElementById('quick-coupon-desc').value = '';
    } catch (e) {
      status.textContent = 'Failed to submit coupon.';
      showToast('Failed to submit coupon');
    } finally {
      setPending(btn, false);
    }
  };
  document.getElementById('update-price').onclick = () => {
    document.getElementById('update-price-container').style.display = 'block';
  };
  document.getElementById('add-website').onclick = () => {
    document.getElementById('add-website-container').style.display = 'block';
  };
  document.getElementById('add-product').onclick = () => {
    document.getElementById('add-product-container').style.display = 'block';
  };
  document.getElementById('submit-update-price').onclick = async () => {
    const status = document.getElementById('status');
    const url = document.getElementById('update-price-url').value.trim();
    const price = parseFloat(document.getElementById('update-price-value').value);
    const currency = document.getElementById('update-price-currency').value.trim();
    if (!url || isNaN(price)) {
      status.textContent = 'Enter valid URL and price';
      return;
    }
    status.textContent = 'Updating price...';
    try {
      await updateProductPrice({ productUrl: url, price, currency });
      status.textContent = 'Price updated';
      document.getElementById('update-price-container').style.display = 'none';
    } catch (e) {
      status.textContent = 'Failed to update price';
    }
  };
  document.getElementById('submit-add-website').onclick = async () => {
    const status = document.getElementById('status');
    const websiteData = {
      url: document.getElementById('add-website-url').value.trim(),
      cartPageHitRegex: document.getElementById('add-website-cart-regex').value.trim(),
      sameWebsiteCheckRegex: document.getElementById('add-website-same-regex').value.trim(),
      productPageHitRegex: document.getElementById('add-website-product-regex').value.trim(),
      productLinkFetchRegex: document.getElementById('add-website-link-regex').value.trim(),
      cartPageInputCouponDiv: document.getElementById('add-website-coupon-input').value.trim(),
      cartPageApplyCouponButtonDiv: document.getElementById('add-website-apply-btn').value.trim(),
      cartPageTotalAmountDiv: document.getElementById('add-website-total-div').value.trim(),
      cartPageTotalAmountFetchRegex: document.getElementById('add-website-total-regex').value.trim(),
      currency: document.getElementById('add-website-currency').value.trim(),
      couponList: []
    };
    if (!websiteData.url) {
      status.textContent = 'Enter website URL';
      return;
    }
    status.textContent = 'Adding website...';
    try {
      await addNewWebsite(websiteData);
      status.textContent = 'Website added';
      document.getElementById('add-website-container').style.display = 'none';
    } catch (e) {
      status.textContent = 'Failed to add website';
    }
  };
  document.getElementById('submit-add-product').onclick = async () => {
    const status = document.getElementById('status');
    const productData = {
      productUrl: document.getElementById('add-product-url').value.trim(),
      productTitle: document.getElementById('add-product-title').value.trim(),
      productImageUrl: document.getElementById('add-product-image').value.trim(),
      websiteUrl: document.getElementById('add-product-website').value.trim(),
      price: parseFloat(document.getElementById('add-product-price').value),
      currency: document.getElementById('add-product-currency').value.trim()
    };
    if (!productData.productUrl || !productData.productTitle || isNaN(productData.price)) {
      status.textContent = 'Enter valid product details';
      return;
    }
    status.textContent = 'Adding product...';
    try {
      await addNewProduct(productData);
      status.textContent = 'Product added';
      document.getElementById('add-product-container').style.display = 'none';
    } catch (e) {
      status.textContent = 'Failed to add product';
    }
  };
  document.getElementById('redeem-rewards').onclick = async () => {
    const status = document.getElementById('status');
    status.textContent = 'Redeeming...';
    try {
      const res = await authFetch('/couponextension/rewards/redeem', { method:'POST', body: JSON.stringify({ points: 10, reason: 'Sample Redeem'}) });
      if (!res.ok) { status.textContent='Redeem failed'; return; }
      const j = await res.json();
      status.textContent = j.message || 'Redeemed';
      loadRewards();
    } catch { status.textContent='Redeem error'; }
  };
  const openStoreBtn = document.getElementById('open-store');
  if (openStoreBtn) openStoreBtn.onclick = () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('store/store.html') });
  };
  document.getElementById('earn-demo').onclick = async () => {
    const status = document.getElementById('status');
    status.textContent='Earning...';
    try {
  // Use saveCoupon helper which attaches userId and auth headers reliably
  await saveCoupon('demo.local', 'DEMOPOINT', 'Demo earn');
  status.textContent='Earned demo points';
  await loadRewards();
    } catch { status.textContent='Earn error'; }
  };
  // Profile tab handlers
  document.getElementById('load-profile').onclick = async () => {
    const status = document.getElementById('status');
    status.textContent = 'Loading profile...';
    try {
      const profile = await getProfile();
      document.getElementById('profile-info').innerHTML = `
        <div class="price-row"><span>Name</span><strong>${(profile.firstName || '') + ' ' + (profile.lastName || '')}</strong></div>
        <div class="price-row"><span>Email</span><strong>${profile.email || ''}</strong></div>
        <div class="price-row"><span>Phone</span><strong>${profile.phoneNumber || '—'}</strong></div>
      `;
      status.textContent = 'Profile loaded';
    } catch (e) {
      status.textContent = 'Failed to load profile';
    }
  };
  document.getElementById('edit-profile').onclick = () => {
    document.getElementById('edit-profile-form').style.display = 'block';
  };
  document.getElementById('cancel-edit').onclick = () => {
    document.getElementById('edit-profile-form').style.display = 'none';
  };
  document.getElementById('save-profile').onclick = async () => {
    const status = document.getElementById('status');
    const firstName = document.getElementById('edit-first-name').value.trim();
    const lastName = document.getElementById('edit-last-name').value.trim();
    const phoneNumber = document.getElementById('edit-phone').value.trim();
    status.textContent = 'Saving profile...';
    try {
      await updateProfile({ firstName, lastName, phoneNumber });
      document.getElementById('edit-profile-form').style.display = 'none';
      status.textContent = 'Profile updated';
      // Reload profile
      document.getElementById('load-profile').click();
    } catch (e) {
      status.textContent = 'Failed to update profile';
    }
  };
  document.getElementById('change-password-btn').onclick = () => {
    document.getElementById('change-password-form').style.display = 'block';
  };
  document.getElementById('cancel-password').onclick = () => {
    document.getElementById('change-password-form').style.display = 'none';
  };
  document.getElementById('save-password').onclick = async () => {
    const status = document.getElementById('status');
    const oldPassword = document.getElementById('old-password').value;
    const newPassword = document.getElementById('new-password').value;
    if (!oldPassword || !newPassword) {
      status.textContent = 'Fill both passwords';
      return;
    }
    status.textContent = 'Changing password...';
    try {
      await changePassword({ oldPassword, newPassword });
      document.getElementById('change-password-form').style.display = 'none';
      status.textContent = 'Password changed';
    } catch (e) {
      status.textContent = 'Failed to change password';
    }
  };
});
