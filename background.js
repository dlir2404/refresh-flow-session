// Background service worker
console.log('[Session Refresher] Background script loaded');

// Handle messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getSettings') {
    chrome.storage.local.get(
      ['refreshMinutes', 'webhookUrl', 'webhookKey', 'enabled'],
      (result) => {
        sendResponse({
          refreshMinutes: result.refreshMinutes || 30,
          webhookUrl: result.webhookUrl || '',
          webhookKey: result.webhookKey || '',
          enabled: result.enabled !== false
        });
      }
    );
    return true;
  }

  if (request.action === 'settingsUpdated') {
    // Notify all labs.google tabs to reinitialize
    chrome.tabs.query({ url: 'https://labs.google/*' }, (tabs) => {
      tabs.forEach(tab => {
        chrome.tabs.sendMessage(tab.id, { action: 'reinitialize' })
          .catch(() => {
            // Tab might not have content script yet, reload it
            chrome.tabs.reload(tab.id);
          });
      });
    });
    sendResponse({ success: true });
    return true;
  }

  if (request.action === 'sessionFetched') {
    handleSessionData(request.data);
    sendResponse({ success: true });
    return true;
  }
});

function handleSessionData(data) {
  chrome.storage.local.get(['webhookUrl', 'webhookKey'], (result) => {
    if (!result.webhookUrl) {
      console.log('[Session Refresher] No webhook URL configured');
      return;
    }

    const payload = {
      access_token: data.access_token,
      user: data.user,
      expires: data.expires,
      timestamp: new Date().toISOString()
    };

    // Add key if configured
    if (result.webhookKey) {
      payload.key = result.webhookKey;
    }

    console.log('[Session Refresher] Sending to webhook:', result.webhookUrl);

    fetch(result.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    .then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then(data => {
      console.log('[Session Refresher] Webhook success:', data);
      chrome.storage.local.set({
        lastWebhookCall: new Date().toISOString(),
        lastWebhookStatus: 'success'
      });
    })
    .catch(error => {
      console.error('[Session Refresher] Webhook error:', error);
      chrome.storage.local.set({
        lastWebhookCall: new Date().toISOString(),
        lastWebhookStatus: 'error: ' + error.message
      });
    });
  });
}

// Set defaults on install
chrome.runtime.onInstalled.addListener(() => {
  console.log('[Session Refresher] Extension installed');
  
  chrome.storage.local.get(['refreshMinutes'], (result) => {
    if (!result.refreshMinutes) {
      chrome.storage.local.set({
        refreshMinutes: 30,
        webhookUrl: '',
        webhookKey: '',
        enabled: true
      });
    }
  });
});