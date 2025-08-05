// Update this URL to your backend API base
const API_BASE = 'http://localhost:5000/api/v1';

// 1. Fetch coupons for a specific domain
export async function fetchCoupons(domain) {
  const res = await fetch(`${API_BASE}/couponextension?domain=${encodeURIComponent(domain)}`, {
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to fetch coupons');
  return res.json();
}

// 2. Try/apply all coupons on the cart page
export async function tryCoupons(domain, cartData, coupons) {
  // cartData: { cartTotal, items, ... } (structure depends on site)
  // coupons: array of coupon codes
  const res = await fetch(`${API_BASE}/couponextension/try`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ domain, cartData, coupons })
  });
  if (!res.ok) throw new Error('Failed to try coupons');
  return res.json();
}

// 3. Save a new working coupon
export async function saveCoupon(domain, code, description = '', userId = null) {
  const res = await fetch(`${API_BASE}/couponextension`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ domain, code, description, userId })
  });
  if (!res.ok) throw new Error('Failed to save coupon');
  return res.json();
}

// 4. Add item to watchlist
export async function addToWatchlist(userId, product) {
  const res = await fetch(`${API_BASE}/watchlist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ userId, product })
  });
  if (!res.ok) throw new Error('Failed to add to watchlist');
  return res.json();
}

// 5. Get price history for a product
export async function getPriceHistory(productId) {
  const res = await fetch(`${API_BASE}/pricehistory/${encodeURIComponent(productId)}`, {
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to fetch price history');
  return res.json();
}

// 6. Compare prices for a product across sites
export async function comparePrices(productId) {
  const res = await fetch(`${API_BASE}/compareprices/${encodeURIComponent(productId)}`, {
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to compare prices');
  return res.json();
}

// 7. Rewards: get and redeem points
export async function getRewards(userId) {
  const res = await fetch(`${API_BASE}/rewards/${encodeURIComponent(userId)}`, {
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to fetch rewards');
  return res.json();
}

export async function redeemRewards(userId, productId) {
  const res = await fetch(`${API_BASE}/rewards/redeem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ userId, productId })
  });
  if (!res.ok) throw new Error('Failed to redeem rewards');
  return res.json();
}

// 8. Affiliate tracking (set affiliate cookie or redirect)
export async function trackAffiliate(domain, productUrl) {
  const res = await fetch(`${API_BASE}/affiliate/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ domain, productUrl })
  });
  if (!res.ok) throw new Error('Failed to track affiliate');
  return res.json();
}
