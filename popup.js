// Load settings on popup open
document.addEventListener('DOMContentLoaded', loadSettings);

// Save settings
document.getElementById('saveBtn').addEventListener('click', saveSettings);

// Reset settings
document.getElementById('resetBtn').addEventListener('click', resetSettings);

function loadSettings() {
  chrome.storage.local.get(
    ['refreshMinutes', 'webhookUrl', 'webhookKey'],
    (result) => {
      if (result.refreshMinutes) {
        document.getElementById('refreshMinutes').value = result.refreshMinutes;
      }
      if (result.webhookUrl) {
        document.getElementById('webhookUrl').value = result.webhookUrl;
      }
      if (result.webhookKey) {
        document.getElementById('webhookKey').value = result.webhookKey;
      }
    }
  );
}

function saveSettings() {
  const refreshMinutes = parseInt(document.getElementById('refreshMinutes').value);
  const webhookUrl = document.getElementById('webhookUrl').value;
  const webhookKey = document.getElementById('webhookKey').value;

  // Validation
  if (!refreshMinutes || refreshMinutes < 5) {
    showStatus('Thời gian reload phải tối thiểu 5 phút!', 'error');
    return;
  }

  if (!webhookUrl) {
    showStatus('Vui lòng nhập Webhook URL!', 'error');
    return;
  }

  // Validate URL
  try {
    new URL(webhookUrl);
  } catch (e) {
    showStatus('Webhook URL không hợp lệ!', 'error');
    return;
  }

  // Save to storage
  chrome.storage.local.set(
    {
      refreshMinutes: refreshMinutes,
      webhookUrl: webhookUrl,
      webhookKey: webhookKey,
      enabled: true
    },
    () => {
      showStatus('✓ Cài đặt đã được lưu! Đang reload page...', 'success');
      
      // Notify background script
      chrome.runtime.sendMessage(
        { action: 'settingsUpdated' },
        (response) => {
          console.log('Settings updated notification sent');
        }
      );

      // Reload current tab
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          chrome.tabs.reload(tabs[0].id);
        }
      });

      // Close popup after 1 second
      setTimeout(() => {
        window.close();
      }, 1000);
    }
  );
}

function resetSettings() {
  if (confirm('Bạn chắc chắn muốn reset tất cả cài đặt?')) {
    chrome.storage.local.clear(() => {
      document.getElementById('refreshMinutes').value = 30;
      document.getElementById('webhookUrl').value = '';
      document.getElementById('webhookKey').value = '';
      showStatus('✓ Đã reset cài đặt!', 'success');
      
      setTimeout(() => {
        window.close();
      }, 1500);
    });
  }
}

function showStatus(message, type) {
  const statusDiv = document.getElementById('status');
  statusDiv.textContent = message;
  statusDiv.className = `status-message ${type}`;
  statusDiv.style.display = 'block';
}
