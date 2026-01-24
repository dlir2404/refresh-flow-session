// Content script for labs.google pages
let sessionFetchTimeout;
let countdownInterval;
let reloadTimeout;
let isInitialized = false;
let stylesInjected = false;

function injectBadgeStyles() {
  if (stylesInjected || document.getElementById('refresh-badge-styles')) return;
  
  const style = document.createElement('style');
  style.id = 'refresh-badge-styles';
  style.textContent = `
    .refresh-badge {
      position: fixed;
      bottom: 20px;
      right: 20px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 12px 16px;
      border-radius: 20px;
      font-size: 16px;
      font-weight: bold;
      font-family: 'Courier New', monospace;
      box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
      z-index: 999999 !important;
      user-select: none;
      cursor: default;
      text-align: center;
      min-width: 70px;
      transition: all 0.3s ease;
    }
    
    .refresh-badge:hover {
      transform: scale(1.05);
      box-shadow: 0 6px 16px rgba(102, 126, 234, 0.6);
    }
    
    .refresh-badge.with-user-info {
      padding: 10px 14px;
      font-size: 14px;
    }
    
    .refresh-badge.reloading {
      background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
      animation: refresh-pulse 0.5s infinite;
    }
    
    .refresh-badge.error {
      background: linear-gradient(135deg, #fa709a 0%, #fee140 100%);
    }
    
    .refresh-badge.warning {
      background: linear-gradient(135deg, #ffa751 0%, #ffe259 100%);
    }
    
    @keyframes refresh-pulse {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.1); }
    }
  `;
  
  // Insert into head or documentElement (whichever exists)
  const target = document.head || document.documentElement;
  if (target) {
    target.appendChild(style);
    stylesInjected = true;
  }
}

// Initialize when DOM is ready
function initialize() {
  if (isInitialized) return;
  isInitialized = true;
  
  // Ensure styles are injected
  injectBadgeStyles();
  
  clearAllTimers();
  removeBadge();
  
  console.log('[Session Refresher] Initializing...');
  
  chrome.runtime.sendMessage({ action: 'getSettings' }, (settings) => {
    if (chrome.runtime.lastError) {
      console.error('[Session Refresher] Error getting settings:', chrome.runtime.lastError);
      return;
    }
    
    if (!settings || !settings.enabled) {
      console.log('[Session Refresher] Disabled');
      return;
    }

    const refreshMs = settings.refreshMinutes * 60 * 1000;
    console.log(`[Session Refresher] Starting timer: ${settings.refreshMinutes} minutes`);

    // Schedule session fetch (15 seconds after page load)
    sessionFetchTimeout = setTimeout(() => {
      fetchSession(settings);
    }, 15000);

    // Schedule page reload
    reloadTimeout = setTimeout(() => {
      console.log('[Session Refresher] Reloading page...');
      const badge = document.getElementById('refresh-badge');
      if (badge) {
        badge.textContent = 'RELOADING...';
        badge.classList.add('reloading');
      }
      setTimeout(() => {
        window.location.reload();
      }, 500);
    }, refreshMs);

    // Show countdown badge
    showBadgeTimer(settings.refreshMinutes);
  });
}

function clearAllTimers() {
  if (sessionFetchTimeout) clearTimeout(sessionFetchTimeout);
  if (countdownInterval) clearInterval(countdownInterval);
  if (reloadTimeout) clearTimeout(reloadTimeout);
}

function fetchSession(settings) {
  console.log('[Session Refresher] Fetching session data...');
  
  if (!settings.webhookUrl) {
    console.warn('[Session Refresher] Webhook URL not configured');
    updateBadgeWarning('⚠ No webhook');
    return;
  }
  
  fetch('https://labs.google/fx/api/auth/session', {
    method: 'GET',
    credentials: 'include',
    headers: { 'Accept': 'application/json' }
  })
  .then(response => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  })
  .then(data => {
    console.log('[Session Refresher] Session fetched:', data.user?.email);
    
    chrome.runtime.sendMessage({
      action: 'sessionFetched',
      data: data
    }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('[Session Refresher] Send error:', chrome.runtime.lastError);
      }
    });

    updateBadgeWithUserInfo(data.user);
  })
  .catch(error => {
    console.error('[Session Refresher] Fetch error:', error);
    updateBadgeError();
  });
}

function showBadgeTimer(refreshMinutes) {
  removeBadge();
  
  // Ensure styles are injected before creating badge
  injectBadgeStyles();
  
  // Wait for body to exist
  const waitForBody = setInterval(() => {
    if (document.body) {
      clearInterval(waitForBody);
      
      const badge = document.createElement('div');
      badge.id = 'refresh-badge';
      badge.className = 'refresh-badge';
      document.body.appendChild(badge);
      
      let remainingSeconds = refreshMinutes * 60;
      
      function updateBadge() {
        if (remainingSeconds <= 0) {
          badge.textContent = 'RELOADING...';
          badge.classList.add('reloading');
          clearInterval(countdownInterval);
          return;
        }
        
        const mins = Math.floor(remainingSeconds / 60);
        const secs = remainingSeconds % 60;
        badge.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
        remainingSeconds--;
      }
      
      updateBadge();
      countdownInterval = setInterval(updateBadge, 1000);
    }
  }, 100);
}

function updateBadgeWithUserInfo(user) {
  const badge = document.getElementById('refresh-badge');
  if (badge && user?.name) {
    badge.title = `${user.name}\n${user.email}`;
    badge.classList.add('with-user-info');
  }
}

function updateBadgeError() {
  const badge = document.getElementById('refresh-badge');
  if (badge) {
    badge.textContent = '⚠ Error';
    badge.classList.add('error');
    badge.title = 'Failed to fetch session';
  }
}

function updateBadgeWarning(message) {
  const badge = document.getElementById('refresh-badge');
  if (badge) {
    badge.textContent = message;
    badge.classList.add('warning');
  }
}

function removeBadge() {
  const badge = document.getElementById('refresh-badge');
  if (badge) {
    clearInterval(countdownInterval);
    badge.remove();
  }
}

// Initialize on load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialize);
} else {
  initialize();
}

// Cleanup on unload
window.addEventListener('beforeunload', clearAllTimers);