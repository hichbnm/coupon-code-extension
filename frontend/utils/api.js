// Update this URL to your backend API base
const API_BASE = 'http://localhost:5000/api/v1';
let authToken = null; // legacy (kept for compatibility)

export function setAuthToken(token) { authToken = token; }

// Build headers per-call by reading chrome.storage.local to avoid race conditions
async function getAuthHeaders(json = true) {
  const h = {};
  if (json) h['Content-Type'] = 'application/json';
  try {
    const token = await new Promise(r => chrome.storage.local.get(['authToken'], v => r(v.authToken)));
    if (token) {
      h['Authorization'] = `Bearer ${token}`;
      return h;
    }
  } catch (e) {
    // ignore
  }
  // fallback to module-scoped token if present
  if (authToken) h['Authorization'] = `Bearer ${authToken}`;
  return h;
}

// Derive userId from storage or token payload
async function getStoredUserId() {
  try {
    const sid = await new Promise(r => chrome.storage.local.get(['userId'], v => r(v.userId)));
    if (sid) return sid;
    // try to extract from authToken
    const token = await new Promise(r => chrome.storage.local.get(['authToken'], v => r(v.authToken)));
    if (token) {
      try {
        const parts = token.split('.');
        if (parts.length >= 2) {
          const payload = JSON.parse(atob(parts[1].replace(/-/g,'+').replace(/_/g,'/')));
          return payload.id || payload._id || payload.sub || payload.userId || payload.user_id || payload.uid || (payload.user && (payload.user.id || payload.user._id || payload.user.userId)) || null;
        }
      } catch (e) {}
    }
  } catch (e) {}
  return null;
}

// 1. Fetch coupons for a specific domain (align with backend: POST /couponextension/get-coupon { url })
export async function fetchCoupons(domain) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/couponextension/get-coupon`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify({ url: domain })
  });
  if (!res.ok) throw new Error('Failed to fetch coupons');
  const json = await res.json();
  return json.data || [];
}

// 2. Try/apply all coupons on the cart page
export async function tryCoupons(domain, cartData, coupons) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/couponextension/try`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify({ domain, cartData, coupons })
  });
  if (!res.ok) throw new Error('Failed to try coupons');
  return res.json();
}

// 3. Save a new working coupon
// 3. Save a new working coupon (backend expects: POST /couponextension/add-coupon with websiteUrl, couponTtile, couponText, couponDiscountType?, couponDiscount?)
export async function saveCoupon(domain, code, description = '') {
  // Try multiple websiteUrl variants to match how WebsiteModel.url may be stored
  // Ensure website record exists: backend's get-coupon auto-creates a placeholder when missing
  try { await fetchCoupons(domain).catch(()=>null); } catch(e) { /* ignore */ }
  const tried = new Set();
  const candidates = [];
  if (domain) {
    candidates.push(domain);
    if (!domain.startsWith('www.')) candidates.push('www.' + domain);
    if (domain.startsWith('www.')) candidates.push(domain.replace(/^www\./, ''));
    if (!domain.startsWith('http')) {
      candidates.push('https://' + domain);
      candidates.push('http://' + domain);
    }
  } else {
    candidates.push(domain);
  }

  let lastErr = null;
  // grab userId from storage or decode token so backend can award user points
  const storeUserId = await getStoredUserId();
  for (const w of candidates) {
    if (!w || tried.has(w)) continue;
    tried.add(w);
  const payload = { websiteUrl: w, couponTitle: code, couponText: description || code };
    if (storeUserId) payload.userId = storeUserId;
  // Debug: log what we will send so developer can confirm userId/token derived
  try { console.debug('saveCoupon - will send payload', { websiteUrl: w, userId: payload.userId || null, couponTitle: payload.couponTitle }); } catch (e) {}
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE}/couponextension/add-coupon`, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify(payload)
      });
      const json = await res.json().catch(()=>null);
      if (res.ok) return json;
      // If server explicitly says website not found, try next variant
      const msg = (json && (json.message || json.error)) || res.statusText || 'Failed to save coupon';
      if (/website not found/i.test(msg)) {
        lastErr = new Error(msg);
        continue;
      }
      const e = new Error(msg);
      e.response = json;
      throw e;
    } catch (e) {
      lastErr = e;
      // try next variant
    }
  }
  throw lastErr || new Error('Website not found');
}

// 3b. Add referral link (backend POST /couponextension/referral-links expects { title?, link })
export async function addReferralLink(linkData) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/couponextension/add-referral-link`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify(linkData)
  });
  if (!res.ok) throw new Error('Failed to add referral link');
  return res.json();
}

// 4. Add item to watchlist
export async function addToWatchlist(userId, product) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/couponextension/add-product-touser`, {
    method: 'POST',
    headers,
    credentials: 'include',
  body: JSON.stringify({ userid: userId, productUrl: product.url, productTitle: product.title, productImageUrl: product.image, price: product.price })
  });
  if (!res.ok) throw new Error('Failed to add to watchlist');
  return await res.json();
}

// 5. Get price history for a product
export async function getPriceHistory(productId) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/couponextension/get-product-details`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify({ productUrl: productId })
  });
  if (!res.ok) throw new Error('Failed to fetch price history');
  const json = await res.json();
  return json.data?.product?.priceHistory || [];
}

// 6. Compare prices for a product across sites
export async function comparePrices(productId) {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE}/couponextension/get-smiliar-products`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify({ productTitle: productId })
    });
    if (!res.ok) {
      // return empty result instead of throwing to keep UI responsive
      console.warn('comparePrices: non-ok response', res.status);
      return {};
    }
    const json = await res.json();
    return json.data || {};
  } catch (e) {
    console.error('comparePrices error', e);
    return {};
  }
}

// 7. Rewards: get and redeem points
export async function getRewards() {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/couponextension/rewards`, { method:'GET', headers, credentials:'include' });
  if (!res.ok) throw new Error('Failed to get rewards');
  return (await res.json()).data;
}

export async function redeemRewards(points=10, reason='Redeem') {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/couponextension/rewards/redeem`, { method:'POST', headers, credentials:'include', body: JSON.stringify({ points, reason }) });
  if (!res.ok) throw new Error('Redeem failed');
  return (await res.json()).data;
}

// 8. Affiliate tracking (set affiliate cookie or redirect)
export async function trackAffiliate(domain, productUrl) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/couponextension/affiliate/track`, { method:'POST', headers, credentials:'include', body: JSON.stringify({ domain, productUrl }) });
  if (!res.ok) throw new Error('Failed to track affiliate');
  return await res.json();
}

export async function fetchWatchlist(userId){
  // Use the auth module's GET route which exposes the watchlist at /auth/user/:userId/watchlist
  // This avoids body/POST mismatches and matches server-side controller expectations.
  const headers = await getAuthHeaders(false);
  const res = await fetch(`${API_BASE}/auth/user/${userId}/watchlist`, { method: 'GET', headers, credentials: 'include' });
  const json = await res.json();
  return json;
}

// Referral links & auth utilities
export async function getReferralLinks() {
  const headers = await getAuthHeaders(false);
  const res = await fetch(`${API_BASE}/couponextension/referral-links`, {
    method: 'GET',
    headers,
    credentials: 'include'
  });
  if (!res.ok) throw new Error('Failed to load referral links');
  const json = await res.json();
  return json.data || [];
}

export async function isAuthenticated() {
  const headers = await getAuthHeaders(false);
  const res = await fetch(`${API_BASE}/couponextension/isauthenticated`, {
    method: 'GET',
    headers,
    credentials: 'include'
  });
  return res.ok;
}

// 9. Get user profile
export async function getProfile() {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/auth/profile`, { method: 'GET', headers, credentials: 'include' });
  if (!res.ok) throw new Error('Failed to get profile');
  return (await res.json()).data;
}

// 10. Get single user by ID
export async function getSingleUser(userId) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/auth/single-user/${userId}`, { method: 'GET', headers, credentials: 'include' });
  if (!res.ok) throw new Error('Failed to get user');
  return (await res.json()).data;
}

// 11. Get all users (admin only)
export async function getAllUsers() {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/auth/all-users`, { method: 'GET', headers, credentials: 'include' });
  if (!res.ok) throw new Error('Failed to get users');
  return (await res.json()).data;
}

// 12. Update profile
export async function updateProfile(profileData) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/auth/profile`, { method: 'PATCH', headers, credentials: 'include', body: JSON.stringify(profileData) });
  if (!res.ok) throw new Error('Failed to update profile');
  return (await res.json()).data;
}

// 13. Change password
export async function changePassword(passwordData) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/auth/change-password`, { method: 'PATCH', headers, credentials: 'include', body: JSON.stringify(passwordData) });
  if (!res.ok) throw new Error('Failed to change password');
  return await res.json();
}

// 14. Add product to watchlist (auth route)
export async function addProductToWatchlistAuth(productData) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/auth/login/add-product`, { method: 'POST', headers, credentials: 'include', body: JSON.stringify(productData) });
  if (!res.ok) throw new Error('Failed to add to watchlist');
  return await res.json();
}

// 15. Remove product from watchlist (auth route)
export async function removeProductFromWatchlistAuth(productData) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/auth/login/remove-product-watch-list`, { method: 'POST', headers, credentials: 'include', body: JSON.stringify(productData) });
  if (!res.ok) throw new Error('Failed to remove from watchlist');
  return await res.json();
}

// 16. Update product price
export async function updateProductPrice(priceData) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/couponextension/update-product-price`, { method: 'PATCH', headers, credentials: 'include', body: JSON.stringify(priceData) });
  if (!res.ok) throw new Error('Failed to update price');
  return await res.json();
}

// 17. Remove product from watchlist (couponextension route)
export async function removeProductFromWatchlistCE(productData) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/couponextension/remove-product-fromwatchlist`, { method: 'DELETE', headers, credentials: 'include', body: JSON.stringify(productData) });
  if (!res.ok) throw new Error('Failed to remove from watchlist');
  return await res.json();
}

// 18. Get website details
export async function getWebsiteDetails(url) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/couponextension/website-details`, { method: 'POST', headers, credentials: 'include', body: JSON.stringify({ url }) });
  if (!res.ok) throw new Error('Failed to get website details');
  return (await res.json()).data;
}

// 19. Add new website
export async function addNewWebsite(websiteData) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/couponextension/add-new-website`, { method: 'POST', headers, credentials: 'include', body: JSON.stringify(websiteData) });
  if (!res.ok) throw new Error('Failed to add website');
  return (await res.json()).data;
}

// 20. Add new product
export async function addNewProduct(productData) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/couponextension/add-new-product`, { method: 'POST', headers, credentials: 'include', body: JSON.stringify(productData) });
  if (!res.ok) throw new Error('Failed to add product');
  return (await res.json()).data;
}

// 21. Get website details (another route)
export async function getWebsiteDetailsAlt(payload) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/couponextension/get-website-details`, { method: 'POST', headers, credentials: 'include', body: JSON.stringify(payload) });
  if (!res.ok) throw new Error('Failed to get website');
  return (await res.json()).data;
}

// 22. Remove referral link
export async function removeReferralLink(linkData) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/couponextension/remove-referral-link`, { method: 'DELETE', headers, credentials: 'include', body: JSON.stringify(linkData) });
  if (!res.ok) throw new Error('Failed to remove referral link');
  return await res.json();
}
