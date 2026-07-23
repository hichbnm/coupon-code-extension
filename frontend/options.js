// options.js — populate the disclosure line. Use chrome.i18n when available so the line
// localizes with the browser; fall back to the exact English policy phrase.
(function () {
  var msg = 'Affiliate disclosure: merchants may pay us affiliate commissions.';
  try {
    if (typeof chrome !== 'undefined' && chrome.i18n) {
      msg = chrome.i18n.getMessage('disclosure') || msg;
    }
  } catch (e) {}
  document.getElementById('disclosure').textContent = msg;
})();
