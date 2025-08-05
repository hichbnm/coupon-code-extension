
// Helper to get the current active tab
function getCurrentTab() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      resolve(tabs[0]);
    });
  });
}

// Display coupons in the popup
function displayCoupons(coupons) {
  const couponList = document.getElementById('coupon-list');
  couponList.innerHTML = '';
  if (!coupons || coupons.length === 0) {
    document.getElementById('status').textContent = 'No coupons found.';
    return;
  }
  document.getElementById('status').textContent = '';
  coupons.forEach(coupon => {
    const li = document.createElement('li');
    li.textContent = coupon.code + ' - ' + (coupon.description || '');
    couponList.appendChild(li);
  });
}

// Fetch coupons from content script
async function fetchCouponsFromContentScript() {
  const status = document.getElementById('status');
  status.textContent = 'Loading...';
  try {
    const tab = await getCurrentTab();
    chrome.tabs.sendMessage(tab.id, { type: 'GET_COUPONS' }, (response) => {
      if (chrome.runtime.lastError) {
        status.textContent = 'Extension not active on this page.';
        return;
      }
      if (!response || !response.coupons) {
        status.textContent = 'No coupons found.';
        return;
      }
      displayCoupons(response.coupons);
    });
  } catch (e) {
    status.textContent = 'Error fetching coupons.';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('fetch-coupons').onclick = fetchCouponsFromContentScript;
});
