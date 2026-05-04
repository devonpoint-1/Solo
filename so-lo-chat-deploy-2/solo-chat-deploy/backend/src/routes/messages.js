// ============================================================
//  Messages Routes — /api/messages
// ============================================================
const router = require('express').Router();
const db     = require('../db/database');

// GET /api/messages/:convId
router.get('/:convId', (req, res) => {
  const { limit = 50, before } = req.query;

  // Verify membership
  const member = db.prepare('SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ?')
    .get(req.params.convId, req.user.id);
  if (!member) return res.status(403).json({ error: 'Not a member' });

  const msgs = db.prepare(`
    SELECT m.*, u.display_name as sender_name, u.avatar_url as sender_avatar,
           u.color as sender_color, u.username as sender_username
    FROM messages m
    LEFT JOIN users u ON u.id = m.sender_id
    WHERE m.conversation_id = ?
    ${before ? 'AND m.created_at < ?' : ''}
    ORDER BY m.created_at DESC
    LIMIT ?
  `).all(req.params.convId, ...(before ? [before] : []), parseInt(limit));

  // Mark as read
  db.prepare(`
    UPDATE conversation_participants SET unread_count = 0
    WHERE conversation_id = ? AND user_id = ?
  `).run(req.params.convId, req.user.id);

  res.json(msgs.reverse());
});

// POST /api/messages/:convId
router.post('/:convId', (req, res) => {
  const { type = 'text', content, media_url, media_name, media_size,
          reply_to_id, is_forwarded, lat, lng } = req.body;

  const member = db.prepare('SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ?')
    .get(req.params.convId, req.user.id);
  if (!member) return res.status(403).json({ error: 'Not a member' });

  const msg = db.prepare(`
    INSERT INTO messages
      (conversation_id, sender_id, type, content, media_url, media_name,
       media_size, reply_to_id, is_forwarded, lat, lng)
    VALUES (?,?,?,?,?,?,?,?,?,?,?) RETURNING *
  `).get(req.params.convId, req.user.id, type, content || null,
         media_url || null, media_name || null, media_size || null,
         reply_to_id || null, is_forwarded ? 1 : 0, lat || null, lng || null);

  db.prepare('UPDATE conversations SET last_message_at = unixepoch() WHERE id = ?')
    .run(req.params.convId);
  db.prepare(`
    UPDATE conversation_participants SET unread_count = unread_count + 1
    WHERE conversation_id = ? AND user_id != ?
  `).run(req.params.convId, req.user.id);

  res.status(201).json(msg);
});

// PATCH /api/messages/:id — edit, react, star
router.patch('/:id', (req, res) => {
  const { content, reactions, is_starred, is_deleted } = req.body;
  const msg = db.prepare('SELECT * FROM messages WHERE id = ?').get(req.params.id);
  if (!msg) return res.status(404).json({ error: 'Not found' });
  if (msg.sender_id !== req.user.id && !is_starred && !reactions)
    return res.status(403).json({ error: 'Forbidden' });

  db.prepare(`
    UPDATE messages SET
      content   = COALESCE(?, content),
      reactions = COALESCE(?, reactions),
      is_starred= COALESCE(?, is_starred),
      is_deleted= COALESCE(?, is_deleted),
      edited_at = CASE WHEN ? IS NOT NULL THEN unixepoch() ELSE edited_at END
    WHERE id = ?
  `).run(content||null, reactions||null, is_starred??null, is_deleted??null, content||null, req.params.id);

  res.json({ success: true });
});

// DELETE /api/messages/:id
router.delete('/:id', (req, res) => {
  const msg = db.prepare('SELECT * FROM messages WHERE id = ? AND sender_id = ?')
    .get(req.params.id, req.user.id);
  if (!msg) return res.status(404).json({ error: 'Not found or not owner' });
  db.prepare('UPDATE messages SET is_deleted = 1, content = NULL WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
