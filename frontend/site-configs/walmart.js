// Walmart site config (example - verify selectors in real pages)
function parsePrice(text) {
  if (!text) return null;
  const cleaned = text.replace(/[^0-9.,]/g, '').replace(/,/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

const walmartConfig = {
  domains: ['walmart.com', 'www.walmart.com'],
  selectors: {
    couponInput: 'input[name*="promo"], input[id*="promo"], input[name*="coupon"], input[id*="coupon"]',
    applyButton: 'button:contains("Apply"), button[data-automation-id*="apply"]',
    price: 'span.price-characteristic, .price-display, .prod-PriceHero .price-characteristic',
    successMessage: '.success, .promo-applied, [data-automation-id*="promo-applied"]'
  },
  parsePrice
};

export default walmartConfig;

export function extractProduct() {
  const title = document.querySelector('h1')?.innerText?.trim();
  const idMatch = window.location.pathname.match(/ip\/(\d+)/);
  const id = idMatch ? idMatch[1] : null;
  const priceText = document.querySelector(walmartConfig.selectors.price)?.innerText;
  const price = parsePrice(priceText);
  const image = document.querySelector('img')?.src || null;
  return { id, title, price, image, url: window.location.href };
}
