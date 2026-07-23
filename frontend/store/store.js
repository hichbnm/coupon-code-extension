// store.js — Free Gifts storefront. Lists catalog + cart-driven suggestions, redeems items.
const API_BASE = 'http://localhost:5000/api/v1';

function getStore(keys) { return new Promise(r => chrome.storage.local.get(keys, r)); }
async function authHeaders() {
  const { authToken } = await getStore(['authToken']);
  return authToken ? { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` } : { 'Content-Type': 'application/json' };
}
function setStatus(m) { document.getElementById('status').textContent = m || ''; }

function itemCard(item, { eligible = true, shortBy = 0 } = {}) {
  const div = document.createElement('div');
  div.className = 'card' + (eligible ? '' : ' locked');
  const cost = `${(item.pointsCost || 0).toLocaleString('en-US')} points (${item.dollarLabel || '$' + ((item.pointsCost || 0) / 100).toFixed(2)})`;
  div.innerHTML = `<h4>${item.title}</h4>
    <div>${item.description || ''}</div>
    <div class="cost">${cost}</div>`;
  const btn = document.createElement('button');
  btn.textContent = eligible ? 'Redeem' : `Need ${shortBy} more pts`;
  btn.disabled = !eligible;
  btn.onclick = () => redeem(item._id, btn);
  div.appendChild(btn);
  return div;
}

async function redeem(itemId, btn) {
  btn.disabled = true; setStatus('Redeeming…');
  try {
    const res = await fetch(`${API_BASE}/freegift/redeem`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ itemId }) });
    const j = await res.json();
    if (!res.ok) { setStatus(j.message || 'Redeem failed'); btn.disabled = false; return; }
    setStatus(`${j.message}. New balance: ${j.data?.balance} ($${((j.data?.balance || 0) / 100).toFixed(2)})`);
    load();
  } catch { setStatus('Redeem error'); btn.disabled = false; }
}

async function load() {
  // eligibility (also gives balance)
  try {
    const res = await fetch(`${API_BASE}/freegift/eligible`, { headers: await authHeaders() });
    if (res.ok) {
      const j = await res.json();
      const d = j.data || {};
      document.getElementById('balance').textContent = `Balance: ${(d.balance || 0).toLocaleString('en-US')} points ($${(d.balanceDollars || 0).toFixed(2)})`;
      const cat = document.getElementById('catalog'); cat.innerHTML = '';
      (d.eligible || []).forEach(i => cat.appendChild(itemCard(i, { eligible: true })));
      (d.locked || []).forEach(i => cat.appendChild(itemCard(i, { eligible: false, shortBy: i.shortBy })));
    } else {
      // not logged in: show public catalog without eligibility
      const c = await (await fetch(`${API_BASE}/freegift/catalog`)).json();
      const cat = document.getElementById('catalog'); cat.innerHTML = '';
      (c.data || []).forEach(i => cat.appendChild(itemCard(i, { eligible: false, shortBy: i.pointsCost })));
      document.getElementById('balance').textContent = 'Balance: (log in to see and redeem)';
    }
  } catch { setStatus('Could not load store (is the backend running?)'); }

  // cart-driven suggestions
  try {
    const { userEmail, installId } = await getStore(['userEmail', 'installId']);
    const res = await fetch(`${API_BASE}/freegift/course-suggestions`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ email: userEmail, installId }) });
    if (res.ok) {
      const j = await res.json();
      const box = document.getElementById('suggestions'); box.innerHTML = '';
      const s = (j.data?.suggestions) || [];
      if (!s.length) { box.innerHTML = '<div style="color:#666">No suggestions yet — shop a bit and check back.</div>'; }
      s.forEach(i => box.appendChild(itemCard(i, { eligible: i.eligible, shortBy: i.shortBy })));
    }
  } catch {}
}

document.addEventListener('DOMContentLoaded', load);
