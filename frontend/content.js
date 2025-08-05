// content.js - Injected into shopping sites to auto-apply coupons and collect product data
import { fetchCoupons, tryCoupons, saveCoupon, addToWatchlist, getPriceHistory, comparePrices, trackAffiliate } from './utils/api.js';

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

  // 3. If on cart/checkout, try all coupons
  if (isCartPage && coupons.length > 0) {
    // Example: Find coupon input and apply button (site-specific selectors needed)
    const couponInput = document.querySelector('input[name*=coupon], input[id*=coupon]');
    const applyBtn = document.querySelector('button[name*=apply], button[id*=apply], button:contains("Apply")');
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
        couponInput.value = coupon.code;
        applyBtn.click();
        await new Promise(r => setTimeout(r, 2000));
        // Optionally, check if discount applied and report best coupon
      }
      observer.disconnect();
      // TODO: Show best coupon to user
    }
  }

  // 4. Listen for user entering a new coupon
  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (form && form.querySelector('input[name*=coupon], input[id*=coupon]')) {
      const input = form.querySelector('input[name*=coupon], input[id*=coupon]');
      const code = input.value;
      // After submit, check if coupon worked (site-specific logic)
      setTimeout(async () => {
        // TODO: Detect if coupon worked (site-specific)
        const worked = true;
        if (worked) {
          // TODO: Get userId if available
          await saveCoupon(domain, code, 'User submitted');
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

  // 6. Listen for messages from popup
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'GET_COUPONS') {
      sendResponse({ coupons });
    }
    if (msg.type === 'GET_BEST_COUPON') {
      // TODO: Return best coupon if available
      sendResponse({ bestCoupon: null });
    }
    if (msg.type === 'GET_PRODUCT_INFO') {
      // TODO: Extract product info from page
      sendResponse({ product: null });
    }
    // Add more message handlers as needed
    return true; // async
  });
})();

// Note: For production, selectors and logic must be customized per site.
