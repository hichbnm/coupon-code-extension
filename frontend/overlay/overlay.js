// overlay.js — compliant on-page overlay window rendered into a Shadow DOM root.
// Depends on window.__CE.{i18n, points}. Exposes window.__CE.Overlay.render(host, opts).
//
// opts = {
//   locale, count, pointsBalance, estimate:{points,dollars}, rate, hasEmail, brand,
//   callbacks: { onApply, onClose, onEmailSubmit }
// }
// Returns { destroy() }.
(function () {
  const CE = (typeof window !== 'undefined' && (window.__CE = window.__CE || {})) || {};

  function render(host, opts) {
    const i18n = CE.i18n;
    const points = CE.points;
    const t = (k, v) => i18n.t(k, opts.locale, v);

    const rootEl = document.createElement('div');
    rootEl.id = 'coupon-ext-host';
    rootEl.style.cssText = 'position:fixed;top:16px;right:16px;z-index:2147483647;';
    const shadow = rootEl.attachShadow({ mode: 'open' });

    const rate = opts.rate || 0;
    const ratePct = Math.round(rate * 100);
    const perTen = points.pointsToDollars(Math.round(10 * rate * 100));
    const est = opts.estimate || { points: 0, dollars: '$0.00' };
    const count = (opts.count || 0).toLocaleString('en-US');

    const emailBlock = opts.hasEmail ? '' :
      `<div class="email"><input type="email" placeholder="you@email.com"/><button class="emailbtn">Submit</button></div>
       <div class="footer">${t('emailPrompt')}</div>`;

    // Sidebar body: the collapsed label plus (when expanded) the free stuff the user can afford.
    const items = Array.isArray(opts.eligibleItems) ? opts.eligibleItems : [];
    const sideItems = items.length
      ? '<ul class="side-list">' + items.slice(0, 8).map(i =>
          `<li>${(i.title || 'Gift')} — ${i.dollarLabel || ''}</li>`).join('') + '</ul>'
      : '';

    shadow.innerHTML = `
      <style>
        *{box-sizing:border-box;}
        .card{width:340px;font-family:system-ui,Arial,sans-serif;background:#fff;color:#1a1a1a;
          border:1px solid #e0e0e0;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.2);
          padding:14px 16px;position:relative;line-height:1.35;}
        .x{position:absolute;top:6px;left:8px;font-size:13px;line-height:1;background:none;
          border:none;cursor:pointer;color:#888;padding:2px 4px;}
        .x:hover{color:#333;}
        .brand{display:flex;align-items:center;gap:8px;font-weight:800;margin:2px 0 8px 16px;font-size:15px;letter-spacing:-.2px;}
        .brand img{width:22px;height:22px;border-radius:6px;}
        .brand em{color:#e5322d;font-style:normal;}
        .result{text-align:center;padding:18px 6px;}
        .result .big{font-size:17px;font-weight:800;margin-bottom:6px;}
        .result.saved .big{color:#0a7d33;}
        .result .sub{font-size:12px;color:#555;margin-bottom:12px;}
        .result .ok{padding:10px 18px;border:none;border-radius:8px;background:#1a1a1a;color:#fff;
          font-size:13px;font-weight:700;cursor:pointer;}
        .headline{font-size:11px;color:#444;margin-bottom:8px;}
        .found{font-size:15px;font-weight:600;margin-bottom:6px;}
        .points{font-size:13px;margin:6px 0;}
        .willget{font-size:12px;color:#0a7d33;margin-bottom:8px;}
        .apply{width:100%;padding:12px;border:none;border-radius:8px;background:#e5322d;color:#fff;
          font-size:13px;font-weight:700;cursor:pointer;}
        .apply:hover{background:#c92a26;}
        .banner{font-size:11px;color:#0a7d33;margin:6px 0;font-weight:600;}
        .never{font-size:11px;color:#555;margin:8px 0;}
        .footer{font-size:10px;color:#777;margin-top:8px;}
        .disc{font-size:10px;color:#555;margin-top:6px;font-weight:600;}
        .email{display:flex;gap:6px;margin-top:8px;}
        .email input{flex:1;padding:6px;border:1px solid #ccc;border-radius:6px;font-size:12px;}
        .email button{padding:6px 10px;border:none;border-radius:6px;background:#1a73e8;color:#fff;cursor:pointer;}
        .side{position:absolute;right:100%;top:20px;margin-right:6px;width:44px;height:auto;overflow:hidden;
          background:#fffbe6;border:1px solid #f0e0a0;border-radius:8px;padding:8px;font-size:11px;
          transition:width .2s ease;white-space:nowrap;cursor:default;}
        .side:hover{width:230px;white-space:normal;}
        .side-list{margin:6px 0 0;padding-left:16px;display:none;}
        .side:hover .side-list{display:block;}
        .side-list li{margin:2px 0;}
      </style>
      <div class="card">
        <button class="x" title="close">&#10005;</button>
        <div class="side">${t('seeFreeStuff')}${sideItems}</div>
        <div class="brand">${opts.logoUrl ? `<img src="${opts.logoUrl}" alt=""/>` : ''}<span>Coupon<em>Saver</em></span></div>
        <div class="headline">${t('headlineCount', { count })}</div>
        <div class="found">${t('foundForCart')}</div>
        <div class="points">Balance: ${points.formatPoints(opts.pointsBalance || 0)}</div>
        <div class="willget">You will get: ${points.formatPoints(est.points)}</div>
        <button class="apply">${t('applyBtn')}</button>
        <div class="banner">Activate ~${ratePct}% back (&#8776;${perTen} per $10) — merchants pay us, you earn rewards.</div>
        <div class="never">${t('neverSuppress')}</div>
        ${emailBlock}
        <div class="footer">${t('pointsFooter')}</div>
        <div class="disc">${t('disclosure')}</div>
      </div>`;

    const cb = opts.callbacks || {};
    shadow.querySelector('.x').addEventListener('click', () => cb.onClose && cb.onClose());
    shadow.querySelector('.apply').addEventListener('click', () => cb.onApply && cb.onApply());
    const emailBtn = shadow.querySelector('.emailbtn');
    if (emailBtn) emailBtn.addEventListener('click', () => {
      const v = shadow.querySelector('.email input').value.trim();
      if (v && cb.onEmailSubmit) cb.onEmailSubmit(v);
    });

    host.appendChild(rootEl);

    // Replace the card body with a result state after Apply:
    //  - a coupon worked  -> "You saved $X with code Y!" + points earned
    //  - none worked      -> "Best price guaranteed" (spec requirement)
    function showResult(best, earnedPoints) {
      const card = shadow.querySelector('.card');
      if (!card) return;
      const saved = best && best.discountAbs > 0;
      const big = saved
        ? t('youSaved', { amount: '$' + best.discountAbs.toFixed(2), code: best.code })
        : t('bestPriceGuaranteed');
      const sub = earnedPoints != null ? `+${points.formatPoints(earnedPoints)}` : '';
      card.innerHTML = `
        <button class="x" title="close">&#10005;</button>
        <div class="brand">${opts.logoUrl ? `<img src="${opts.logoUrl}" alt=""/>` : ''}<span>Coupon<em>Saver</em></span></div>
        <div class="result ${saved ? 'saved' : ''}">
          <div class="big">${saved ? '🎉 ' : '✓ '}${big}</div>
          <div class="sub">${sub}</div>
          <button class="ok">OK</button>
        </div>
        <div class="disc">${t('disclosure')}</div>`;
      const close = () => rootEl.remove();
      card.querySelector('.x').addEventListener('click', close);
      card.querySelector('.ok').addEventListener('click', close);
    }

    return { destroy() { rootEl.remove(); }, showResult };
  }

  CE.Overlay = { render };
})();
