// ============================================================
//  Users Routes — /api/users
// ============================================================
const router = require('express').Router();
const db     = require('../db/database');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path   = require('path');
const fs     = require('fs');

// GET /api/users/search
router.get('/search', (req, res) => {
  const { q } = req.query;
  if (!q || q.length < 2) return res.json([]);
  const users = db.prepare(`
    SELECT id, username, display_name, avatar_url, color, status_text, is_online, last_seen
    FROM users WHERE (username LIKE ? OR display_name LIKE ?) AND id != ? AND is_blocked = 0 LIMIT 20
  `).all(`%${q}%`, `%${q}%`, req.user.id);
  res.json(users);
});

// GET /api/users/online
router.get('/online', (req, res) => {
  const users = db.prepare(`
    SELECT id, username, display_name, avatar_url, color, is_online, last_seen
    FROM users WHERE is_online = 1 AND id != ?
  `).all(req.user.id);
  res.json(users);
});

// GET /api/users/:id
router.get('/:id', (req, res) => {
  const user = db.prepare(`
    SELECT id, username, display_name, avatar_url, color, status_text, is_online, last_seen, is_verified
    FROM users WHERE id = ?
  `).get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

// PATCH /api/users/me — update profile
router.patch('/me', (req, res) => {
  const { display_name, status_text, color, language, theme } = req.body;
  db.prepare(`
    UPDATE users SET
      display_name = COALESCE(?, display_name),
      status_text  = COALESCE(?, status_text),
      color        = COALESCE(?, color),
      language     = COALESCE(?, language),
      theme        = COALESCE(?, theme),
      updated_at   = unixepoch()
    WHERE id = ?
  `).run(display_name||null, status_text??null, color||null, language||null, theme||null, req.user.id);
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  const { password_hash, ...safe } = updated;
  res.json(safe);
});

// PATCH /api/users/me/password
router.patch('/me/password', async (req, res) => {
  const { old_password, new_password } = req.body;
  if (!old_password || !new_password || new_password.length < 6)
    return res.status(400).json({ error: 'Invalid passwords' });
  const valid = await bcrypt.compare(old_password, req.user.password_hash);
  if (!valid) return res.status(401).json({ error: 'Wrong current password' });
  const hash = await bcrypt.hash(new_password, 12);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, req.user.id);
  res.json({ success: true });
});

module.exports = router;
