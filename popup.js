// Popup script
document.addEventListener('DOMContentLoaded', loadSettings);

const saveBtn = document.getElementById('saveBtn');
const resetBtn = document.getElementById('resetBtn');
const statusDiv = document.getElementById('status');

saveBtn.addEventListener('click', saveSettings);
resetBtn.addEventListener('click', resetSettings);

function loadSettings() {
  chrome.storage.local.get(
    ['refreshMinutes', 'webhookUrl', 'webhookKey', 'enabled', 'lastWebhookCall', 'lastWebhookStatus'],
    (result) => {
      document.getElementById('refreshMinutes').value = result.refreshMinutes || 30;
      document.getElementById('webhookUrl').value = result.webhookUrl || '';
      document.getElementById('webhookKey').value = result.webhookKey || '';
      
      if (result.lastWebhookCall) {
        const date = new Date(result.lastWebhookCall);
        const timeStr = date.toLocaleString('vi-VN');
        showStatus(
          `Lần gọi webhook cuối: ${timeStr}\nTrạng thái: ${result.lastWebhookStatus}`,
          'info'
        );
      }
    }
  );
}

function saveSettings() {
  const refreshMinutes = parseInt(document.getElementById('refreshMinutes').value);
  const webhookUrl = document.getElementById('webhookUrl').value.trim();
  const webhookKey = document.getElementById('webhookKey').value.trim();

  // Validation
  if (refreshMinutes < 1 || refreshMinutes > 1440) {
    showStatus('Thời gian reload phải từ 1-1440 phút!', 'error');
    return;
  }

  if (webhookUrl && !isValidUrl(webhookUrl)) {
    showStatus('URL webhook không hợp lệ!', 'error');
    return;
  }

  // Save to storage
  chrome.storage.local.set(
    {
      refreshMinutes,
      webhookUrl,
      webhookKey,
      enabled: true
    },
    () => {
      showStatus('✓ Đã lưu cài đặt!', 'success');
      
      // Notify background to update all tabs
      chrome.runtime.sendMessage({ action: 'settingsUpdated' });
      
      setTimeout(() => {
        statusDiv.textContent = '';
      }, 2000);
    }
  );
}

function resetSettings() {
  if (!confirm('Bạn có chắc muốn reset về mặc định?')) return;
  
  chrome.storage.local.set(
    {
      refreshMinutes: 30,
      webhookUrl: '',
      webhookKey: '',
      enabled: true
    },
    () => {
      loadSettings();
      showStatus('✓ Đã reset về mặc định!', 'success');
      chrome.runtime.sendMessage({ action: 'settingsUpdated' });
    }
  );
}

function showStatus(message, type = 'info') {
  statusDiv.textContent = message;
  statusDiv.className = 'status-message ' + type;
  statusDiv.style.display = 'block';
}

function isValidUrl(string) {
  try {
    const url = new URL(string);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_) {
    return false;
  }
}