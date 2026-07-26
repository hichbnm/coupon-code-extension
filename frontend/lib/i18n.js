// i18n.js — runtime dictionary + locale selection for the injected overlay.
// Pure module: no chrome/window/document at import time so Node can require() it.
// Wrapped in an IIFE: classic content scripts share one global scope, so top-level
// declarations would collide across lib files.
(function () {

const SUPPORTED = ['en', 'es', 'fr', 'de', 'pt', 'it'];

const MESSAGES = {
  en: {
    couponApplied: 'Code {code} applied successfully!',
    headlineCount: 'We have {count} coupons — we search the web for promo codes and never hide high-value ones.',
    foundForCart: 'We found coupons for your shopping cart.',
    applyBtn: 'Apply coupons and also give me my points. I want to save immediately and close this window.',
    neverSuppress: 'Some coupon extensions agree not to show certain high-value coupons in exchange for payment. We never do that. We show every coupon we find.',
    pointsFooter: 'You get points for free gifts, redeemable in our free gifts store, just for pressing Apply. This window will reopen if a coupon is found.',
    reopen: 'This window will reopen if a coupon is found.',
    emailPrompt: 'Submit your email to secure your points and bonuses.',
    seeFreeStuff: 'See the free stuff you have enough points for',
    disclosure: 'Affiliate disclosure: merchants may pay us affiliate commissions.',
    bestPriceGuaranteed: 'Best price guaranteed — no coupon beat the current price.',
    youSaved: 'You saved {amount} with code {code}!',
    tabAccount: 'Account', tabCoupons: 'Coupons', tabRewards: 'Rewards', tabProfile: 'Profile',
    login: 'Log in', signup: 'Sign up', createAccount: 'Create account', logout: 'Log out',
    fetchCoupons: 'Find coupons', applyCoupons: 'Apply coupons', addWatchlist: 'Watch this item',
    priceHistory: 'Price history', comparePrices: 'Compare prices', openStore: 'Free gifts store',
    redeemBtn: 'Redeem', yourWatchlist: 'Your watchlist', couponsHeader: 'Coupons for this site',
    bestApplied: 'Best coupon applied', compareHeader: 'Price comparison',
    tagline: 'Every coupon. Every store.'
  },
  es: {
    couponApplied: '¡Código {code} aplicado con éxito!',
    headlineCount: 'Tenemos {count} cupones — buscamos en la web códigos de promoción y nunca ocultamos los de alto valor.',
    foundForCart: 'Encontramos cupones para tu carrito de compras.',
    applyBtn: 'Aplicar cupones y darme mis puntos. Quiero ahorrar ya y cerrar esta ventana.',
    neverSuppress: 'Algunas extensiones acuerdan no mostrar ciertos cupones de alto valor a cambio de pago. Nosotros nunca hacemos eso. Mostramos todos los cupones que encontramos.',
    pointsFooter: 'Obtienes puntos para regalos gratis, canjeables en nuestra tienda de regalos, solo por pulsar Aplicar. Esta ventana se reabrirá si se encuentra un cupón.',
    reopen: 'Esta ventana se reabrirá si se encuentra un cupón.',
    emailPrompt: 'Envía tu correo para asegurar tus puntos y bonificaciones.',
    seeFreeStuff: 'Mira los regalos para los que tienes suficientes puntos',
    disclosure: 'Divulgación de afiliados: los comercios pueden pagarnos comisiones de afiliado.',
    bestPriceGuaranteed: 'Mejor precio garantizado — ningún cupón superó el precio actual.',
    youSaved: '¡Ahorraste {amount} con el código {code}!',
    tabAccount: 'Cuenta', tabCoupons: 'Cupones', tabRewards: 'Recompensas', tabProfile: 'Perfil',
    login: 'Iniciar sesión', signup: 'Registrarse', createAccount: 'Crear cuenta', logout: 'Cerrar sesión',
    fetchCoupons: 'Buscar cupones', applyCoupons: 'Aplicar cupones', addWatchlist: 'Vigilar este artículo',
    priceHistory: 'Historial de precios', comparePrices: 'Comparar precios', openStore: 'Tienda de regalos',
    redeemBtn: 'Canjear', yourWatchlist: 'Tu lista de seguimiento', couponsHeader: 'Cupones para este sitio',
    bestApplied: 'Mejor cupón aplicado', compareHeader: 'Comparación de precios',
    tagline: 'Cada cupón. Cada tienda.'
  },
  fr: {
    couponApplied: 'Code {code} appliqué avec succès !',
    headlineCount: 'Nous avons {count} coupons — nous parcourons le web pour trouver des codes promo et ne cachons jamais ceux à forte valeur.',
    foundForCart: 'Nous avons trouvé des coupons pour votre panier.',
    applyBtn: 'Appliquer les coupons et me donner mes points. Je veux économiser immédiatement et fermer cette fenêtre.',
    neverSuppress: 'Certaines extensions de coupons acceptent de ne pas afficher certains coupons à forte valeur en échange d’un paiement. Nous ne faisons jamais cela. Nous affichons tous les coupons que nous trouvons.',
    pointsFooter: 'Vous gagnez des points pour des cadeaux gratuits, échangeables dans notre boutique de cadeaux, rien qu’en cliquant sur Appliquer. Cette fenêtre se rouvrira si un coupon est trouvé.',
    reopen: 'Cette fenêtre se rouvrira si un coupon est trouvé.',
    emailPrompt: 'Envoyez votre e-mail pour sécuriser vos points et bonus.',
    seeFreeStuff: 'Voir les cadeaux pour lesquels vous avez assez de points',
    disclosure: 'Divulgation d’affiliation : les marchands peuvent nous verser des commissions d’affiliation.',
    bestPriceGuaranteed: 'Meilleur prix garanti — aucun coupon n’a battu le prix actuel.',
    youSaved: 'Vous avez économisé {amount} avec le code {code} !',
    tabAccount: 'Compte', tabCoupons: 'Coupons', tabRewards: 'Récompenses', tabProfile: 'Profil',
    login: 'Se connecter', signup: 'S’inscrire', createAccount: 'Créer un compte', logout: 'Se déconnecter',
    fetchCoupons: 'Trouver des coupons', applyCoupons: 'Appliquer les coupons', addWatchlist: 'Suivre cet article',
    priceHistory: 'Historique des prix', comparePrices: 'Comparer les prix', openStore: 'Boutique cadeaux',
    redeemBtn: 'Échanger', yourWatchlist: 'Votre liste de suivi', couponsHeader: 'Coupons pour ce site',
    bestApplied: 'Meilleur coupon appliqué', compareHeader: 'Comparaison des prix',
    tagline: 'Chaque coupon. Chaque boutique.'
  },
  de: {
    couponApplied: 'Code {code} erfolgreich angewendet!',
    headlineCount: 'Wir haben {count} Gutscheine — wir durchsuchen das Web nach Promo-Codes und verbergen niemals hochwertige.',
    foundForCart: 'Wir haben Gutscheine für Ihren Warenkorb gefunden.',
    applyBtn: 'Gutscheine anwenden und mir meine Punkte geben. Ich möchte sofort sparen und dieses Fenster schließen.',
    neverSuppress: 'Einige Gutschein-Erweiterungen vereinbaren gegen Bezahlung, bestimmte hochwertige Gutscheine nicht anzuzeigen. Das tun wir niemals. Wir zeigen jeden Gutschein, den wir finden.',
    pointsFooter: 'Sie erhalten Punkte für Gratisgeschenke, einlösbar in unserem Geschenke-Shop, nur durch Klicken auf Anwenden. Dieses Fenster öffnet sich erneut, wenn ein Gutschein gefunden wird.',
    reopen: 'Dieses Fenster öffnet sich erneut, wenn ein Gutschein gefunden wird.',
    emailPrompt: 'Senden Sie Ihre E-Mail, um Ihre Punkte und Boni zu sichern.',
    seeFreeStuff: 'Sehen Sie die Gratisartikel, für die Sie genug Punkte haben',
    disclosure: 'Affiliate-Hinweis: Händler zahlen uns möglicherweise Affiliate-Provisionen.',
    bestPriceGuaranteed: 'Bestpreis garantiert — kein Gutschein hat den aktuellen Preis unterboten.',
    youSaved: 'Sie haben {amount} mit dem Code {code} gespart!',
    tabAccount: 'Konto', tabCoupons: 'Gutscheine', tabRewards: 'Prämien', tabProfile: 'Profil',
    login: 'Anmelden', signup: 'Registrieren', createAccount: 'Konto erstellen', logout: 'Abmelden',
    fetchCoupons: 'Gutscheine finden', applyCoupons: 'Gutscheine anwenden', addWatchlist: 'Artikel beobachten',
    priceHistory: 'Preisverlauf', comparePrices: 'Preise vergleichen', openStore: 'Geschenke-Shop',
    redeemBtn: 'Einlösen', yourWatchlist: 'Ihre Beobachtungsliste', couponsHeader: 'Gutscheine für diese Seite',
    bestApplied: 'Bester angewendeter Gutschein', compareHeader: 'Preisvergleich',
    tagline: 'Jeder Gutschein. Jeder Shop.'
  },
  pt: {
    couponApplied: 'Código {code} aplicado com sucesso!',
    headlineCount: 'Temos {count} cupons — pesquisamos na web por códigos promocionais e nunca escondemos os de alto valor.',
    foundForCart: 'Encontramos cupons para o seu carrinho de compras.',
    applyBtn: 'Aplicar cupons e também me dar meus pontos. Quero economizar imediatamente e fechar esta janela.',
    neverSuppress: 'Algumas extensões de cupons concordam em não mostrar certos cupons de alto valor em troca de pagamento. Nunca fazemos isso. Mostramos todos os cupons que encontramos.',
    pointsFooter: 'Você ganha pontos para presentes grátis, resgatáveis em nossa loja de presentes, apenas por clicar em Aplicar. Esta janela reabrirá se um cupom for encontrado.',
    reopen: 'Esta janela reabrirá se um cupom for encontrado.',
    emailPrompt: 'Envie seu e-mail para garantir seus pontos e bônus.',
    seeFreeStuff: 'Veja os brindes para os quais você tem pontos suficientes',
    disclosure: 'Divulgação de afiliados: os comerciantes podem nos pagar comissões de afiliados.',
    bestPriceGuaranteed: 'Melhor preço garantido — nenhum cupom superou o preço atual.',
    youSaved: 'Você economizou {amount} com o código {code}!',
    tabAccount: 'Conta', tabCoupons: 'Cupons', tabRewards: 'Recompensas', tabProfile: 'Perfil',
    login: 'Entrar', signup: 'Cadastrar', createAccount: 'Criar conta', logout: 'Sair',
    fetchCoupons: 'Buscar cupons', applyCoupons: 'Aplicar cupons', addWatchlist: 'Acompanhar este item',
    priceHistory: 'Histórico de preços', comparePrices: 'Comparar preços', openStore: 'Loja de presentes',
    redeemBtn: 'Resgatar', yourWatchlist: 'Sua lista de acompanhamento', couponsHeader: 'Cupons para este site',
    bestApplied: 'Melhor cupom aplicado', compareHeader: 'Comparação de preços',
    tagline: 'Todo cupom. Toda loja.'
  },
  it: {
    couponApplied: 'Codice {code} applicato con successo!',
    headlineCount: 'Abbiamo {count} coupon — cerchiamo sul web i codici promozionali e non nascondiamo mai quelli di alto valore.',
    foundForCart: 'Abbiamo trovato coupon per il tuo carrello.',
    applyBtn: 'Applica i coupon e dammi anche i miei punti. Voglio risparmiare subito e chiudere questa finestra.',
    neverSuppress: 'Alcune estensioni per coupon accettano di non mostrare certi coupon di alto valore in cambio di un pagamento. Noi non lo facciamo mai. Mostriamo ogni coupon che troviamo.',
    pointsFooter: 'Ottieni punti per regali gratuiti, riscattabili nel nostro negozio di regali, solo premendo Applica. Questa finestra si riaprirà se viene trovato un coupon.',
    reopen: 'Questa finestra si riaprirà se viene trovato un coupon.',
    emailPrompt: 'Invia la tua email per assicurarti punti e bonus.',
    seeFreeStuff: 'Guarda i regali per cui hai abbastanza punti',
    disclosure: 'Informativa di affiliazione: i commercianti potrebbero pagarci commissioni di affiliazione.',
    bestPriceGuaranteed: 'Miglior prezzo garantito — nessun coupon ha battuto il prezzo attuale.',
    youSaved: 'Hai risparmiato {amount} con il codice {code}!',
    tabAccount: 'Account', tabCoupons: 'Coupon', tabRewards: 'Premi', tabProfile: 'Profilo',
    login: 'Accedi', signup: 'Registrati', createAccount: 'Crea account', logout: 'Esci',
    fetchCoupons: 'Trova coupon', applyCoupons: 'Applica coupon', addWatchlist: 'Segui questo articolo',
    priceHistory: 'Storico prezzi', comparePrices: 'Confronta prezzi', openStore: 'Negozio regali',
    redeemBtn: 'Riscatta', yourWatchlist: 'La tua lista', couponsHeader: 'Coupon per questo sito',
    bestApplied: 'Miglior coupon applicato', compareHeader: 'Confronto prezzi',
    tagline: 'Ogni coupon. Ogni negozio.'
  }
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

})();
