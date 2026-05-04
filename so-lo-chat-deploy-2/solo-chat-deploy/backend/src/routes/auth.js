// ============================================================
//  Auth Routes — /api/auth
// ============================================================
const router  = require('express').Router();
const bcrypt  = require('bcryptjs');
const { body, validationResult } = require('express-validator');
const db      = require('../db/database');
const { generateToken, authMiddleware } = require('../middleware/auth');

// POST /api/auth/register
router.post('/register', [
  body('username').trim().isLength({ min: 3, max: 30 }).matches(/^[a-z0-9_]+$/i),
  body('display_name').trim().isLength({ min: 1, max: 60 }),
  body('password').isLength({ min: 6, max: 100 }),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { username, display_name, password, email, phone, color } = req.body;
  const lower = username.toLowerCase();

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(lower);
  if (existing) return res.status(409).json({ error: 'Username already taken' });

  const hash = await bcrypt.hash(password, 12);
  const colors = ['#6c47ff','#db2777','#d97706','#059669','#dc2626','#0891b2','#7c3aed','#f59e0b'];
  const userColor = color || colors[Math.floor(Math.random() * colors.length)];

  const insert = db.prepare(`
    INSERT INTO users (username, display_name, password_hash, email, phone, color, is_online)
    VALUES (?, ?, ?, ?, ?, ?, 1)
  `);
  const result = insert.run(lower, display_name, hash, email || null, phone || null, userColor);

  const user = db.prepare('SELECT * FROM users WHERE rowid = ?').get(result.lastInsertRowid);
  db.prepare('INSERT OR IGNORE INTO user_settings (user_id, wallet_balance) VALUES (?, 100.0)').run(user.id);

  const token = generateToken(user);
  res.status(201).json({
    token,
    user: sanitizeUser(user),
    wallet: { balance: 100.0 }
  });
});

// POST /api/auth/login
router.post('/login', [
  body('username').trim().notEmpty(),
  body('password').notEmpty(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { username, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE').get(username.trim());

  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  if (user.is_blocked) return res.status(403).json({ error: 'Account suspended' });

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  db.prepare('UPDATE users SET is_online = 1, last_seen = unixepoch() WHERE id = ?').run(user.id);

  const settings = db.prepare('SELECT * FROM user_settings WHERE user_id = ?').get(user.id);
  const token    = generateToken(user);

  res.json({
    token,
    user: sanitizeUser(user),
    wallet: { balance: settings?.wallet_balance || 0 }
  });
});

// POST /api/auth/logout
router.post('/logout', authMiddleware, (req, res) => {
  db.prepare('UPDATE users SET is_online = 0, last_seen = unixepoch() WHERE id = ?').run(req.user.id);
  res.json({ success: true });
});

// GET /api/auth/me
router.get('/me', authMiddleware, (req, res) => {
  const settings = db.prepare('SELECT * FROM user_settings WHERE user_id = ?').get(req.user.id);
  res.json({ user: sanitizeUser(req.user), wallet: { balance: settings?.wallet_balance || 0 } });
});

function sanitizeUser(u) {
  const { password_hash, ...safe } = u;
  return safe;
}

module.exports = router;
