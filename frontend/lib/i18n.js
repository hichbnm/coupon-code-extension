// i18n.js — runtime dictionary + locale selection for the injected overlay.
// Pure module: no chrome/window/document at import time so Node can require() it.

const SUPPORTED = ['en', 'es', 'fr', 'de', 'pt', 'it'];

const MESSAGES = {
  en: {
    headlineCount: 'We have {count} coupons — we search the web for promo codes and never hide high-value ones.',
    foundForCart: 'We found coupons for your shopping cart.',
    applyBtn: 'Apply coupons and also give me my points. I want to save immediately and close this window.',
    neverSuppress: 'Some coupon extensions agree not to show certain high-value coupons in exchange for payment. We never do that. We show every coupon we find.',
    pointsFooter: 'You get points for free gifts, redeemable in our free gifts store, just for pressing Apply. This window will reopen if a coupon is found.',
    reopen: 'This window will reopen if a coupon is found.',
    emailPrompt: 'Submit your email to secure your points and bonuses.',
    seeFreeStuff: 'See the free stuff you have enough points for',
    disclosure: 'Affiliate disclosure: merchants may pay us affiliate commissions.'
  },
  es: {
    headlineCount: 'Tenemos {count} cupones — buscamos en la web códigos de promoción y nunca ocultamos los de alto valor.',
    foundForCart: 'Encontramos cupones para tu carrito de compras.',
    applyBtn: 'Aplicar cupones y darme mis puntos. Quiero ahorrar ya y cerrar esta ventana.',
    neverSuppress: 'Algunas extensiones acuerdan no mostrar ciertos cupones de alto valor a cambio de pago. Nosotros nunca hacemos eso. Mostramos todos los cupones que encontramos.',
    pointsFooter: 'Obtienes puntos para regalos gratis, canjeables en nuestra tienda de regalos, solo por pulsar Aplicar. Esta ventana se reabrirá si se encuentra un cupón.',
    reopen: 'Esta ventana se reabrirá si se encuentra un cupón.',
    emailPrompt: 'Envía tu correo para asegurar tus puntos y bonificaciones.',
    seeFreeStuff: 'Mira los regalos para los que tienes suficientes puntos',
    disclosure: 'Divulgación de afiliados: los comercios pueden pagarnos comisiones de afiliado.'
  },
  fr: {}, de: {}, pt: {}, it: {}
};

function pickLocale(browserLang) {
  const base = String(browserLang || 'en').toLowerCase().split('-')[0];
  return SUPPORTED.includes(base) ? base : 'en';
}

function t(key, locale, vars) {
  const loc = SUPPORTED.includes(locale) ? locale : 'en';
  let str = (MESSAGES[loc] && MESSAGES[loc][key]) || MESSAGES.en[key] || key;
  if (vars) {
    for (const k of Object.keys(vars)) {
      str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]);
    }
  }
  return str;
}

const api = { pickLocale, t, SUPPORTED, MESSAGES };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.__CE = Object.assign(window.__CE || {}, { i18n: api });
