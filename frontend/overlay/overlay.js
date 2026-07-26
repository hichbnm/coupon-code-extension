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
        *{box-sizing:border-box;margin:0;padding:0;}
        .card{width:340px;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;
          background:#fff;color:#16181d;border:1px solid #e7e6e3;border-radius:16px;
          box-shadow:0 2px 6px rgba(22,24,29,.08),0 18px 44px rgba(22,24,29,.22);
          padding:16px;position:relative;line-height:1.45;font-size:13px;}
        .x{position:absolute;top:8px;left:10px;font-size:12px;line-height:1;background:none;
          border:none;cursor:pointer;color:#9a9fa9;padding:3px 5px;border-radius:6px;}
        .x:hover{color:#16181d;background:#f0efec;}
        .brand{display:flex;align-items:center;gap:8px;font-weight:700;margin:0 0 10px 18px;
          font-size:14px;letter-spacing:-.01em;}
        .brand img{width:24px;height:24px;border-radius:7px;}
        .brand em{color:#e5322d;font-style:normal;}
        .result{text-align:center;padding:20px 8px 14px;}
        .result .big{font-size:17px;font-weight:750;letter-spacing:-.01em;margin-bottom:6px;}
        .result.saved .big{color:#0a7d33;}
        .result .sub{font-size:12px;font-weight:600;color:#0a7d33;margin-bottom:14px;}
        .result .ok{padding:10px 22px;border:none;border-radius:10px;background:#16181d;color:#fff;
          font-size:13px;font-weight:650;cursor:pointer;}
        .result .ok:hover{background:#000;}
        .headline{font-size:11px;color:#7b818d;margin-bottom:10px;text-wrap:pretty;}
        .found{font-size:15px;font-weight:700;letter-spacing:-.01em;margin-bottom:8px;}
        .points{display:flex;justify-content:space-between;font-size:12px;color:#4a4f59;
          background:#f6f5f2;border:1px solid #f0efec;border-radius:10px;padding:8px 10px;margin-bottom:4px;}
        .points strong{color:#16181d;font-weight:650;}
        .willget{display:flex;justify-content:space-between;font-size:12px;color:#0a7d33;font-weight:650;
          background:rgba(10,125,51,.07);border:1px solid rgba(10,125,51,.15);border-radius:10px;
          padding:8px 10px;margin-bottom:10px;}
        .apply{width:100%;padding:13px 14px;border:none;border-radius:12px;background:#e5322d;color:#fff;
          font-size:13.5px;font-weight:700;letter-spacing:-.005em;cursor:pointer;line-height:1.3;
          box-shadow:0 1px 2px rgba(229,50,45,.28),0 6px 16px rgba(229,50,45,.22);
          transition:background .15s,transform .08s;}
        .apply:hover{background:#c8241f;}
        .apply:active{transform:translateY(1px);}
        .banner{font-size:11px;color:#0a7d33;margin:8px 0 0;font-weight:650;text-align:center;}
        .never{font-size:11px;color:#7b818d;margin:10px 0 0;text-wrap:pretty;}
        .footer{font-size:10px;color:#9a9fa9;margin-top:8px;text-wrap:pretty;}
        .disc{font-size:10px;color:#7b818d;font-weight:600;margin-top:10px;padding-top:9px;
          border-top:1px solid #f0efec;text-align:center;}
        .email{display:flex;gap:6px;margin-top:10px;}
        .email input{flex:1;padding:8px 10px;border:1px solid #e7e6e3;border-radius:9px;font-size:12px;
          font-family:inherit;color:#16181d;outline:none;}
        .email input:focus{border-color:#e5322d;box-shadow:0 0 0 3px rgba(229,50,45,.12);}
        .emailbtn{padding:8px 14px;border:none;border-radius:9px;background:#16181d;color:#fff;
          font-size:12px;font-weight:650;cursor:pointer;}
        .emailbtn:hover{background:#000;}
        .side{position:absolute;right:100%;top:22px;margin-right:8px;width:46px;overflow:hidden;
          background:#fff;border:1px solid #e7e6e3;border-radius:12px;padding:9px;font-size:11px;
          font-weight:600;color:#4a4f59;box-shadow:0 4px 14px rgba(22,24,29,.12);
          transition:width .2s ease;white-space:nowrap;cursor:default;}
        .side:hover{width:230px;white-space:normal;}
        .side-list{margin:8px 0 0;padding-left:16px;display:none;font-weight:500;color:#16181d;}
        .side:hover .side-list{display:block;}
        .side-list li{margin:3px 0;}
      </style>
      <div class="card">
        <button class="x" title="close">&#10005;</button>
        <div class="side">${t('seeFreeStuff')}${sideItems}</div>
        <div class="brand">${opts.logoUrl ? `<img src="${opts.logoUrl}" alt=""/>` : ''}<span>Coupon<em>Saver</em></span></div>
        <div class="headline">${t('headlineCount', { count })}</div>
        <div class="found">${t('foundForCart')}</div>
        <div class="points"><span>Your balance</span><strong>${points.formatPoints(opts.pointsBalance || 0)}</strong></div>
        <div class="willget"><span>You will get</span><span>+${points.formatPoints(est.points)}</span></div>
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
      const saved = !!best;
      const big = !best
        ? t('bestPriceGuaranteed')
        : (best.discountAbs > 0
            ? t('youSaved', { amount: '$' + best.discountAbs.toFixed(2), code: best.code })
            : t('couponApplied', { code: best.code }));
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
