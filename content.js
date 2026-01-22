// Content script for labs.google pages

let sessionFetchTimeout;
let countdownInterval;
let nextRefreshTime = null;

// Inject badge styles immediately
injectBadgeStyles();

function injectBadgeStyles() {
  if (document.getElementById('refresh-badge-styles')) return;
  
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
      display: block !important;
      visibility: visible !important;
      opacity: 1 !important;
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
      font-size: 18px;
    }
    
    .refresh-badge.warning {
      background: linear-gradient(135deg, #ffa751 0%, #ffe259 100%);
      font-size: 18px;
    }
    
    @keyframes refresh-pulse {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.1); }
    }
  `;
  
  document.documentElement.appendChild(style);
}

// Initialize when page loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeRefreshSession);
} else {
  initializeRefreshSession();
}

function initializeRefreshSession() {
  // Clear any existing timeouts
  clearTimeout(sessionFetchTimeout);

  // Request settings from background
  chrome.runtime.sendMessage(
    { action: 'getSettings' },
    (settings) => {
      if (!settings || !settings.enabled) return;

      // Wait 15 seconds before fetching session
      sessionFetchTimeout = setTimeout(() => {
        fetchSession(settings);
      }, 15000);

      // Calculate next refresh time
      nextRefreshTime = Date.now() + (settings.refreshMinutes * 60 * 1000);
      
      // Show badge and start countdown
      showBadgeTimer(settings.refreshMinutes);
    }
  );

  // Handle page visibility - restart timer if page becomes visible again
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      console.log('Page became visible, reinitializing...');
      clearTimeout(sessionFetchTimeout);
      clearInterval(countdownInterval);
      removeBadge();
      initializeRefreshSession();
    }
  });
}

function fetchSession(settings) {
  console.log('Fetching session data...');
  
  // Check if webhook is configured
  if (!settings.webhookUrl) {
    console.warn('Webhook URL is not configured!');
    updateBadgeWarning('⚠ Webhook not configured');
    return;
  }
  
  fetch('https://labs.google/fx/api/auth/session', {
    method: 'GET',
    credentials: 'include',
    headers: {
      'Accept': 'application/json'
    }
  })
    .then(response => {
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return response.json();
    })
    .then(data => {
      console.log('Session data fetched:', data);
      
      // Send to background script to handle webhook
      chrome.runtime.sendMessage(
        {
          action: 'sessionFetched',
          data: data
        },
        (response) => {
          console.log('Session data sent to background:', response);
        }
      );

      // Update badge with user info
      updateBadgeWithUserInfo(data.user);
    })
    .catch(error => {
      console.error('Failed to fetch session:', error);
      updateBadgeError();
    });
}

function showBadgeTimer(refreshMinutes) {
  removeBadge(); // Remove existing badge if any
  
  // Wait for body to be ready
  const target = document.body || document.documentElement;
  
  const badge = document.createElement('div');
  badge.id = 'refresh-badge';
  badge.className = 'refresh-badge';
  
  target.appendChild(badge);
  console.log('Badge created and appended to DOM');
  
  let remainingSeconds = refreshMinutes * 60;
  
  function updateBadge() {
    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;
    
    badge.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    
    if (remainingSeconds <= 0) {
      clearInterval(countdownInterval);
      badge.textContent = 'RELOADING...';
      badge.classList.add('reloading');
    } else {
      remainingSeconds--;
    }
  }
  
  updateBadge(); // Show immediately
  countdownInterval = setInterval(updateBadge, 1000);
}

function updateBadgeWithUserInfo(user) {
  const badge = document.getElementById('refresh-badge');
  if (badge && user && user.name) {
    badge.title = `User: ${user.name}\n${user.email}`;
    badge.classList.add('with-user-info');
  }
}

function updateBadgeError() {
  const badge = document.getElementById('refresh-badge');
  if (badge) {
    badge.textContent = '⚠';
    badge.classList.add('error');
    badge.title = 'Error fetching session data';
  }
}

function updateBadgeWarning(message) {
  const badge = document.getElementById('refresh-badge');
  if (badge) {
    badge.textContent = '⚠';
    badge.classList.add('warning');
    badge.title = message;
  }
}

function removeBadge() {
  const badge = document.getElementById('refresh-badge');
  if (badge) {
    clearInterval(countdownInterval);
    badge.remove();
  }
}

// Listen for page reload/navigation
window.addEventListener('beforeunload', () => {
  clearTimeout(sessionFetchTimeout);
  clearInterval(countdownInterval);
});

// Listen for back/forward navigation
window.addEventListener('pageshow', () => {
  console.log('Page shown (possibly from back/forward)');
  initializeRefreshSession();
});
