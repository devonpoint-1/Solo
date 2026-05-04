// ============================================================
//  so-lo-chat — Database Seeder
// ============================================================
const db     = require('./database');
const bcrypt = require('bcryptjs');

async function seed() {
  console.log('🌱 Seeding database...');

  const users = [
    { username: 'ahmed',  display_name: 'أحمد سعد',    color: '#6c47ff', status_text: 'متاح للتحدث 🟢',     balance: 1250.50 },
    { username: 'sara',   display_name: 'سارة محمود',   color: '#db2777', status_text: 'في اجتماع 📅',        balance: 380.00  },
    { username: 'mona',   display_name: 'منى علي',      color: '#d97706', status_text: 'لا تزعجوني 🎧',       balance: 750.25  },
    { username: 'kamal',  display_name: 'كمال حسن',     color: '#059669', status_text: 'أعمل من المنزل 🏠',  balance: 2100.00 },
    { username: 'layla',  display_name: 'ليلى خالد',    color: '#dc2626', status_text: 'أهلاً بالجميع 😊',   balance: 450.75  },
    { username: 'omar',   display_name: 'عمر سامي',     color: '#0891b2', status_text: '🎮 في منتصف اللعبة', balance: 900.00  },
    { username: 'admin',  display_name: 'المشرف',       color: '#7c3aed', status_text: 'Admin',               balance: 10000.0 },
  ];

  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (id, username, display_name, color, status_text, password_hash, is_online)
    VALUES (?, ?, ?, ?, ?, ?, 1)
  `);
  const insertSettings = db.prepare(`
    INSERT OR IGNORE INTO user_settings (user_id, wallet_balance) VALUES (?, ?)
  `);
  const insertMini = db.prepare(`
    INSERT OR IGNORE INTO mini_apps (id, name, description, icon, url, category, is_featured)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const userIds = {};

  for (const u of users) {
    const hash = await bcrypt.hash(u.username + '123', 10);
    const id   = u.username + '_user';
    userIds[u.username] = id;
    insertUser.run(id, u.username, u.display_name, u.color, u.status_text, hash);
    insertSettings.run(id, u.balance);
  }

  // Seed mini-apps
  const miniApps = [
    ['store',   'متجر',    'تسوق أونلاين', '🛒', 'https://store.example.com',   'shopping',      1],
    ['food',    'طعام',    'توصيل طعام',   '🍔', 'https://food.example.com',    'food',          0],
    ['games',   'ألعاب',   'العب الآن',    '🎮', 'https://games.example.com',   'entertainment', 1],
    ['news',    'أخبار',   'آخر الأخبار',  '📰', 'https://news.example.com',    'news',          0],
    ['health',  'صحة',     'استشارات طبية','🏥', 'https://health.example.com',  'health',        0],
    ['travel',  'سفر',     'احجز رحلتك',   '✈️', 'https://travel.example.com',  'travel',        0],
    ['edu',     'تعليم',   'تعلم مجانًا',  '📚', 'https://edu.example.com',     'education',     1],
    ['finance', 'مالية',   'تتبع أموالك',  '📊', 'https://finance.example.com', 'finance',       0],
    ['taxi',    'تاكسي',   'اطلب سيارة',   '🚕', 'https://taxi.example.com',    'transport',     0],
    ['cinema',  'سينما',   'احجز مقعدك',   '🎬', 'https://cinema.example.com',  'entertainment', 1],
    ['hotel',   'فنادق',   'احجز فندقك',   '🏨', 'https://hotel.example.com',   'travel',        0],
    ['gov',     'خدمات حكومية','خدمات رسمية','🏛️','https://gov.example.com',    'government',    0],
  ];
  miniApps.forEach(a => insertMini.run(...a));

  console.log('✅ Seeded:', users.length, 'users,', miniApps.length, 'mini-apps');
  console.log('🔑 Default password: [username]123  (e.g., ahmed123)');
}

seed().catch(console.error);
