// Background service worker
const REFRESH_INTERVAL_CHECK = 60000; // Check every minute
let refreshTimers = {}; // Track timers per tab

// Listen for tab updates
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url?.includes('labs.google')) {
    initializeTabRefresh(tabId);
  }
});

// Listen for tab removal
chrome.tabs.onRemoved.addListener((tabId) => {
  if (refreshTimers[tabId]) {
    clearTimeout(refreshTimers[tabId]);
    delete refreshTimers[tabId];
  }
});

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getSettings') {
    chrome.storage.local.get(
      ['refreshMinutes', 'webhookUrl', 'webhookKey', 'enabled'],
      (result) => {
        sendResponse({
          refreshMinutes: result.refreshMinutes || 30,
          webhookUrl: result.webhookUrl,
          webhookKey: result.webhookKey,
          enabled: result.enabled !== false
        });
      }
    );
    return true; // Keep the message channel open
  }

  if (request.action === 'settingsUpdated') {
    // Reinitialize refresh for all labs.google tabs
    chrome.tabs.query({ url: 'https://labs.google/*' }, (tabs) => {
      tabs.forEach(tab => {
        initializeTabRefresh(tab.id);
      });
    });
    sendResponse({ success: true });
  }

  if (request.action === 'sessionFetched') {
    // Handle session data and send to webhook
    handleSessionData(request.data, sender.tab.id);
    sendResponse({ success: true });
  }
});

function initializeTabRefresh(tabId) {
  chrome.storage.local.get(['refreshMinutes', 'enabled'], (result) => {
    if (result.enabled === false) return;

    const refreshMinutes = result.refreshMinutes || 30;
    const refreshMillis = refreshMinutes * 60 * 1000;

    // Clear existing timer for this tab
    if (refreshTimers[tabId]) {
      clearTimeout(refreshTimers[tabId]);
    }

    // Set new timer
    refreshTimers[tabId] = setTimeout(() => {
      chrome.tabs.reload(tabId);
      initializeTabRefresh(tabId); // Reschedule after reload
    }, refreshMillis);

    console.log(`Refresh scheduled for tab ${tabId} in ${refreshMinutes} minutes`);
  });
}

function handleSessionData(data, tabId) {
  chrome.storage.local.get(['webhookUrl', 'webhookKey'], (result) => {
    if (!result.webhookUrl) {
      console.log('No webhook URL configured');
      return;
    }

    const payload = {
      access_token: data.access_token,
      key: result.webhookKey || null,
      user: data.user,
      expires: data.expires,
      timestamp: new Date().toISOString()
    };

    fetch(result.webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    })
      .then(response => response.json())
      .then(data => {
        console.log('Webhook response:', data);
        // Store last webhook call info
        chrome.storage.local.set({
          lastWebhookCall: new Date().toISOString(),
          lastWebhookStatus: 'success'
        });
      })
      .catch(error => {
        console.error('Webhook error:', error);
        chrome.storage.local.set({
          lastWebhookCall: new Date().toISOString(),
          lastWebhookStatus: 'error: ' + error.message
        });
      });
  });
}

// Initialize on extension load
chrome.runtime.onInstalled.addListener(() => {
  console.log('Session Refresher extension installed');
  
  // Set default values if not exists
  chrome.storage.local.get(['refreshMinutes', 'webhookUrl'], (result) => {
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
