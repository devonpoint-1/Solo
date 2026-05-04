const router = require('express').Router();
const db     = require('../db/database');

router.get('/', (req, res) => {
  const calls = db.prepare(`
    SELECT c.*,
      cu.display_name as caller_name, cu.avatar_url as caller_avatar, cu.color as caller_color,
      ce.display_name as callee_name,  ce.avatar_url as callee_avatar,  ce.color as callee_color
    FROM calls c
    JOIN users cu ON cu.id = c.caller_id
    JOIN users ce ON ce.id = c.callee_id
    WHERE c.caller_id = ? OR c.callee_id = ?
    ORDER BY c.started_at DESC LIMIT 30
  `).all(req.user.id, req.user.id);
  res.json(calls);
});

router.post('/', (req, res) => {
  const { callee_id, type = 'voice' } = req.body;
  if (!callee_id) return res.status(400).json({ error: 'callee_id required' });
  const call = db.prepare(
    `INSERT INTO calls (caller_id, callee_id, type, status) VALUES (?,?,?,'ringing') RETURNING *`
  ).get(req.user.id, callee_id, type);
  res.status(201).json(call);
});

router.patch('/:id', (req, res) => {
  const { status, duration } = req.body;
  db.prepare(`
    UPDATE calls SET
      status   = COALESCE(?, status),
      duration = COALESCE(?, duration),
      ended_at = CASE WHEN ? IN ('ended','missed','declined') THEN unixepoch() ELSE ended_at END
    WHERE id = ?
  `).run(status||null, duration||null, status||null, req.params.id);
  res.json({ success: true });
});

module.exports = router;
