// Amazon site config (example). Customize selectors and detection logic per real site inspection.
// helper to parse a price string into a number
function parsePrice(text) {
  if (!text) return null;
  const cleaned = text.replace(/[^0-9.,]/g, '').replace(/,/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

const amazonConfig = {
  domains: ['amazon.com', 'www.amazon.com'],
  selectors: {
    // Coupon input and apply button selectors — these are examples and must be verified/updated
    couponInput: 'input[name="promoCode"] , input[id*="coupon"], input[name*="coupon"]',
    applyButton: 'button[name*="apply"], #applyCoupon, input[type="submit"][value*="Apply"]',
    // Price selector used to detect changes after applying coupon
    price: '#priceblock_ourprice, #priceblock_dealprice, .a-price .a-offscreen',
    // Success message container selector (site-specific)
    successMessage: '#applied-coupon, .a-alert-content'
  },
  parsePrice
};

export default amazonConfig;

// product extractor for Amazon
export function extractProduct() {
  const title = document.querySelector('#productTitle')?.innerText?.trim();
  const idMatch = window.location.pathname.match(/\/dp\/([A-Z0-9]+)/);
  const id = idMatch ? idMatch[1] : (document.querySelector('#ASIN')?.value || null);
  const priceText = document.querySelector(amazonConfig.selectors.price)?.innerText;
  const price = parsePrice(priceText);
  const image = document.querySelector('#landingImage')?.src || document.querySelector('#imgTagWrapperId img')?.src;
  return { id, title, price, image, url: window.location.href };
}
