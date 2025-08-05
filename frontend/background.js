chrome.runtime.onInstalled.addListener(() => {
  console.log('Coupon Extension installed.');
});

// Example: Listen for messages from popup or content script
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'GREET') {
    sendResponse({ text: 'Hello from background!' });
  }
});
