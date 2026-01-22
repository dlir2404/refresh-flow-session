# Google Labs Session Refresher Extension

Chrome extension để tự động refresh session trên Google Labs với webhook notification.

## Tính năng

✅ **Tự động reload trang** - Refresh theo khoảng thời gian được cấu hình (tối thiểu 5 phút)

✅ **Timer Badge** - Hiển thị badge đếm ngược góc dưới phải

✅ **Session Fetch** - Tự động fetch session data sau 15 giây

✅ **Webhook Notification** - Gửi access token tới webhook của bạn

✅ **Cấu hình dễ dàng** - Giao diện setup đơn giản

## Cài đặt

### 1. Chuẩn bị

Clone hoặc tải project này về máy.

### 2. Cài vào Chrome

1. Mở Chrome, vào `chrome://extensions`
2. Bật **Developer mode** (góc trên phải)
3. Click **Load unpacked**
4. Chọn folder `refresh-flow-session`

### 3. Cấu hình

1. Click icon extension góc trên phải
2. Nhập:
   - **Thời gian reload** (phút): Tối thiểu 5 phút
   - **Webhook URL**: Link webhook để nhận access token
   - **Tham số Key** (tuỳ chọn): Key tùy chỉnh gửi cùng với data

3. Click **Lưu cài đặt**

## Cách hoạt động

### Khi cài đặt xong:

```
Bạn vào https://labs.google/... 
         ↓
    [Chờ 15 giây]
         ↓
Fetch https://labs.google/fx/api/auth/session
         ↓
Nhận dữ liệu (user, email, image, access_token...)
         ↓
Gửi POST tới webhook của bạn
         ↓
Badge hiển thị timer đếm ngược
         ↓
Sau X phút → Tự động reload trang
```

## Webhook Format

Extension sẽ gửi POST request tới webhook URL của bạn với body:

```json
{
  "access_token": "ya29.a0AUMWg_...",
  "key": "my_secret_key",
  "user": {
    "name": "My Huynh",
    "email": "my786e9bc1@vnttnv.zuasdjee.name.ng",
    "image": "https://lh3.googleusercontent.com/a/..."
  },
  "expires": "2026-01-22T04:32:13.000Z",
  "timestamp": "2026-01-22T04:16:13.000Z"
}
```

## Webhook Implementation (Ví dụ)

### Node.js + Express

```javascript
app.post('/webhook', (req, res) => {
  const { access_token, key, user, expires } = req.body;
  
  console.log('Received session:', {
    user: user.email,
    token: access_token.substring(0, 20) + '...',
    expires: expires
  });
  
  // Xử lý access_token ở đây
  res.json({ success: true });
});
```

### Python + Flask

```python
@app.route('/webhook', methods=['POST'])
def webhook():
    data = request.get_json()
    access_token = data.get('access_token')
    key = data.get('key')
    user = data.get('user')
    
    print(f"User: {user['email']}, Token: {access_token[:20]}...")
    
    return {'success': True}
```

## Lưu ý

- **Bảo mật**: Webhook URL của bạn sẽ nhận access token, hãy bảo mật nó tốt
- **Tham số Key**: Nên dùng key để xác thực webhook request
- **Reload tối thiểu**: 5 phút (Google Labs có thể có rate limit)
- **Khả năng khôi phục**: Nếu lỗi, extension sẽ tiếp tục thử lại

## Xử lý sự cố

### Extension không hoạt động?

1. Kiểm tra URL lab là `https://labs.google/...`
2. Kiểm tra webhook URL có hợp lệ không
3. Kiểm tra console (F12 → Console) có lỗi không
4. Thử reload extension (chrome://extensions → Reload)

### Webhook không nhận dữ liệu?

1. Kiểm tra firewall/network
2. Kiểm tra webhook URL có accessible không
3. Kiểm tra server logs
4. Thử test webhook với Postman/curl

## File Structure

```
refresh-flow-session/
├── manifest.json      # Chrome extension config
├── popup.html        # Settings UI
├── popup.js          # Settings logic
├── background.js     # Service worker (timer, webhook)
├── content.js        # Page injection (badge, session fetch)
├── styles.css        # All styles
└── README.md         # This file
```

## API Reference

### Storage Keys

- `refreshMinutes`: Thời gian reload (phút)
- `webhookUrl`: URL webhook
- `webhookKey`: Tham số key tuỳ chọn
- `enabled`: Enable/disable extension
- `lastWebhookCall`: Lần cuối gọi webhook
- `lastWebhookStatus`: Status lần cuối

### Message Actions

**getSettings**: Lấy cài đặt từ background
```javascript
chrome.runtime.sendMessage({ action: 'getSettings' }, (settings) => {
  console.log(settings);
});
```

**sessionFetched**: Thông báo session đã fetch (từ content → background)
```javascript
chrome.runtime.sendMessage({
  action: 'sessionFetched',
  data: sessionData
});
```

## License

MIT License

## Liên hệ

Nếu có vấn đề hoặc cần hỗ trợ, hãy liên hệ.
