# 💬 so-lo-chat — Super App

> تطبيق مراسلة احترافي متكامل — Chat · Wallet · Mini-Apps · 11 لغة

---

## ✨ المميزات

| الميزة | الوصف |
|--------|-------|
| 💬 محادثات | فردية وجماعية مع E2EE |
| 📞 مكالمات | صوتية وفيديو عبر WebRTC |
| 💳 محفظة رقمية | تحويل أموال فوري بين المستخدمين |
| 🧩 Mini-Apps | منصة تطبيقات مصغرة (مثل WeChat) |
| 📖 Stories | حالات تختفي بعد 24 ساعة |
| 🌍 11 لغة | AR, EN, TR, FA, FR, HE, ES, IT, UR, RU, ZH |
| 🌙 الوضع الداكن/الفاتح | سمتان كاملتان |
| 📱 متجاوب | يعمل على الموبايل والكمبيوتر |

---

## 🗄️ قاعدة البيانات (11 جدول)

```
users                    — المستخدمون
conversations            — المحادثات
conversation_participants — مشاركو المحادثات
messages                 — الرسائل
message_status           — حالة القراءة
contacts                 — جهات الاتصال
statuses                 — الحالات (Stories)
calls                    — المكالمات
wallet_transactions      — تحويلات الأموال
user_settings            — إعدادات المستخدم
mini_apps                — سجل التطبيقات المصغرة
```

---

## 🚀 النشر السريع (5 دقائق)

### المتطلبات
- Node.js 18+
- npm 9+

### خطوات النشر

```bash
# 1. انسخ الملفات إلى السيرفر
scp -r solo-chat-deploy/ user@yourserver:/home/user/

# 2. سجّل الدخول للسيرفر
ssh user@yourserver

# 3. انتقل للمجلد
cd solo-chat-deploy

# 4. انسخ ملف so-lo-chat.html هنا
cp /path/to/so-lo-chat.html ./

# 5. شغّل سكريبت النشر
chmod +x scripts/deploy.sh && ./scripts/deploy.sh
```

### نشر بـ Docker

```bash
cd solo-chat-deploy

# أنشئ ملف .env
cp backend/.env.example backend/.env
nano backend/.env  # عدّل JWT_SECRET و BASE_URL

# شغّل بـ Docker Compose
cd docker
docker-compose up -d

# تحقق من الحالة
docker-compose ps
docker-compose logs -f app
```

---

## ⚙️ الإعداد (backend/.env)

```env
NODE_ENV=production
PORT=3001
BASE_URL=https://yourdomain.com
JWT_SECRET=your-super-secret-key-here
CLIENT_ORIGIN=https://yourdomain.com
```

---

## 🔑 حسابات تجريبية

| المستخدم | كلمة المرور | الرصيد |
|---------|-----------|--------|
| ahmed | ahmed123 | $1,250 |
| sara | sara123 | $380 |
| mona | mona123 | $750 |
| kamal | kamal123 | $2,100 |
| admin | admin123 | $10,000 |

---

## 📡 API Reference

### Auth
```
POST /api/auth/register   — إنشاء حساب
POST /api/auth/login      — تسجيل الدخول
POST /api/auth/logout     — تسجيل الخروج
GET  /api/auth/me         — معلومات المستخدم الحالي
```

### Conversations
```
GET    /api/conversations      — قائمة المحادثات
POST   /api/conversations      — محادثة جديدة
PATCH  /api/conversations/:id  — تحديث الإعدادات
DELETE /api/conversations/:id  — حذف المحادثة
```

### Messages
```
GET    /api/messages/:convId   — جلب الرسائل
POST   /api/messages/:convId   — إرسال رسالة
PATCH  /api/messages/:id       — تعديل / تفاعل
DELETE /api/messages/:id       — حذف رسالة
```

### Wallet
```
GET  /api/wallet/balance    — الرصيد الحالي
GET  /api/wallet/history    — سجل المعاملات
POST /api/wallet/transfer   — تحويل أموال
POST /api/wallet/topup      — إيداع (تجريبي)
```

### Mini-Apps
```
GET  /api/mini              — جميع التطبيقات
GET  /api/mini/featured     — التطبيقات المميزة
POST /api/mini/:id/open     — فتح تطبيق
```

### Media
```
POST /api/media/upload      — رفع ملف (max 50MB)
```

---

## 🔌 Socket.IO Events

### من العميل → السيرفر
```javascript
socket.emit('message:send',   { conversation_id, type, content })
socket.emit('typing:start',   { conversation_id })
socket.emit('typing:stop',    { conversation_id })
socket.emit('message:read',   { conversation_id, message_ids })
socket.emit('message:react',  { message_id, emoji, conversation_id })
socket.emit('call:invite',    { callee_id, type, offer })
socket.emit('call:answer',    { caller_id, answer })
socket.emit('call:ice',       { peer_id, candidate })
socket.emit('call:end',       { peer_id })
socket.emit('wallet:transfer',{ to_user_id, amount, currency })
```

### من السيرفر → العميل
```javascript
socket.on('message:new',      (message) => {})
socket.on('typing:start',     ({ user_id, display_name }) => {})
socket.on('typing:stop',      ({ user_id }) => {})
socket.on('message:read',     ({ user_id, message_ids }) => {})
socket.on('message:react',    ({ message_id, reactions }) => {})
socket.on('call:incoming',    ({ caller_id, caller_name, type }) => {})
socket.on('call:answered',    ({ callee_id }) => {})
socket.on('call:ended',       ({ from }) => {})
socket.on('user_online',      ({ user_id, online }) => {})
socket.on('wallet:received',  ({ from_name, amount }) => {})
```

---

## 🌐 كيفية الاتصال بالـ Backend (من Frontend)

```javascript
// في so-lo-chat.html — غيّر هذا السطر:
const API_BASE = 'https://yourdomain.com/api';
const socket = io('https://yourdomain.com', {
  auth: { token: localStorage.getItem('slc_token') }
});
```

---

## 🔒 الأمان

- ✅ JWT Authentication
- ✅ bcrypt password hashing (rounds: 12)
- ✅ Rate limiting (auth: 10/5min, api: 300/min)
- ✅ Helmet security headers
- ✅ CORS protection
- ✅ Input validation (express-validator)
- ✅ SQL injection prevention (prepared statements)
- ✅ File upload type validation
- ✅ Non-root Docker user

---

## 📁 هيكل المشروع

```
solo-chat-deploy/
├── backend/
│   ├── src/
│   │   ├── server.js          ← نقطة الدخول
│   │   ├── db/
│   │   │   ├── database.js    ← SQLite + 11 جدول
│   │   │   └── seed.js        ← بيانات تجريبية
│   │   ├── middleware/
│   │   │   ├── auth.js        ← JWT middleware
│   │   │   └── rateLimit.js   ← Rate limiting
│   │   ├── routes/
│   │   │   ├── auth.js        ← تسجيل/دخول
│   │   │   ├── users.js       ← المستخدمون
│   │   │   ├── conversations.js← المحادثات
│   │   │   ├── messages.js    ← الرسائل
│   │   │   ├── wallet.js      ← المحفظة
│   │   │   └── calls.js       ← مكالمات + mini + media
│   │   └── services/
│   │       └── socket.js      ← Socket.IO real-time
│   ├── package.json
│   └── .env.example
├── frontend/
│   └── index.html             ← so-lo-chat.html يُنسخ هنا
├── docker/
│   ├── Dockerfile
│   ├── docker-compose.yml
│   └── nginx.conf
├── scripts/
│   └── deploy.sh              ← نشر بأمر واحد
└── README.md
```

---

## 🛠️ تطوير المنصة (إضافة Mini-Apps)

```javascript
// أضف تطبيقك في قاعدة البيانات:
INSERT INTO mini_apps (id, name, description, icon, url, category, is_featured)
VALUES ('myapp', 'تطبيقي', 'وصف التطبيق', '🎯', 'https://myapp.com', 'tools', 1);
```

أو عبر API:
```bash
curl -X POST https://yourdomain.com/api/mini/register \
  -H "Authorization: Bearer ADMIN_TOKEN" \
  -d '{"id":"myapp","name":"تطبيقي","url":"https://myapp.com"}'
```

---

**so-lo-chat v1.0** · Node.js + SQLite + Socket.IO + 11 Languages
