// ============================================================
//  Conversations Routes — /api/conversations
// ============================================================
const router = require('express').Router();
const db     = require('../db/database');

// GET /api/conversations — list my conversations
router.get('/', (req, res) => {
  const convs = db.prepare(`
    SELECT c.*, cp.is_muted, cp.is_pinned, cp.is_starred, cp.unread_count,
           (SELECT content FROM messages WHERE conversation_id = c.id 
            AND is_deleted = 0 ORDER BY created_at DESC LIMIT 1) as last_message,
           (SELECT created_at FROM messages WHERE conversation_id = c.id 
            ORDER BY created_at DESC LIMIT 1) as last_message_at
    FROM conversations c
    JOIN conversation_participants cp ON cp.conversation_id = c.id
    WHERE cp.user_id = ?
    ORDER BY COALESCE(last_message_at, c.created_at) DESC
  `).all(req.user.id);

  const result = convs.map(c => {
    const participants = db.prepare(`
      SELECT u.id, u.username, u.display_name, u.avatar_url, u.color, u.is_online,
             u.last_seen, u.status_text, cp.role
      FROM conversation_participants cp
      JOIN users u ON u.id = cp.user_id
      WHERE cp.conversation_id = ?
    `).all(c.id);
    return { ...c, participants };
  });

  res.json(result);
});

// POST /api/conversations — create direct or group
router.post('/', (req, res) => {
  const { type, user_id, name, color, description, members } = req.body;

  if (type === 'direct') {
    // Check if direct conv already exists
    const existing = db.prepare(`
      SELECT c.id FROM conversations c
      JOIN conversation_participants cp1 ON cp1.conversation_id = c.id AND cp1.user_id = ?
      JOIN conversation_participants cp2 ON cp2.conversation_id = c.id AND cp2.user_id = ?
      WHERE c.type = 'direct'
      LIMIT 1
    `).get(req.user.id, user_id);

    if (existing) return res.json({ id: existing.id, existing: true });

    const conv = db.prepare(`INSERT INTO conversations (type, created_by) VALUES ('direct', ?) RETURNING *`)
      .get(req.user.id);
    db.prepare('INSERT INTO conversation_participants (conversation_id, user_id, role) VALUES (?,?,?)')
      .run(conv.id, req.user.id, 'admin');
    db.prepare('INSERT INTO conversation_participants (conversation_id, user_id, role) VALUES (?,?,?)')
      .run(conv.id, user_id, 'member');
    return res.status(201).json(conv);
  }

  if (type === 'group') {
    const conv = db.prepare(`
      INSERT INTO conversations (type, name, color, description, created_by)
      VALUES ('group', ?, ?, ?, ?) RETURNING *
    `).get(name, color || '#6c47ff', description || '', req.user.id);

    const allMembers = [req.user.id, ...(members || [])];
    allMembers.forEach((uid, i) => {
      db.prepare('INSERT OR IGNORE INTO conversation_participants (conversation_id, user_id, role) VALUES (?,?,?)')
        .run(conv.id, uid, i === 0 ? 'admin' : 'member');
    });

    // System message
    db.prepare(`
      INSERT INTO messages (conversation_id, sender_id, type, content)
      VALUES (?, 'system', 'system', ?)
    `).run(conv.id, `تم إنشاء مجموعة "${name}"`);

    return res.status(201).json(conv);
  }

  res.status(400).json({ error: 'Invalid type' });
});

// PATCH /api/conversations/:id — update settings
router.patch('/:id', (req, res) => {
  const { is_muted, is_pinned, is_starred } = req.body;
  db.prepare(`
    UPDATE conversation_participants
    SET is_muted = COALESCE(?, is_muted),
        is_pinned = COALESCE(?, is_pinned),
        is_starred = COALESCE(?, is_starred)
    WHERE conversation_id = ? AND user_id = ?
  `).run(is_muted, is_pinned, is_starred, req.params.id, req.user.id);
  res.json({ success: true });
});

// DELETE /api/conversations/:id
router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM conversation_participants WHERE conversation_id = ? AND user_id = ?')
    .run(req.params.id, req.user.id);
  res.json({ success: true });
});

module.exports = router;
