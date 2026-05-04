// ============================================================
//  Wallet Routes — /api/wallet
// ============================================================
const router = require('express').Router();
const db     = require('../db/database');

// GET /api/wallet/balance
router.get('/balance', (req, res) => {
  const s = db.prepare('SELECT wallet_balance FROM user_settings WHERE user_id = ?').get(req.user.id);
  res.json({ balance: s?.wallet_balance || 0, currency: 'USD' });
});

// GET /api/wallet/history
router.get('/history', (req, res) => {
  const txs = db.prepare(`
    SELECT t.*,
      fu.display_name as from_name, fu.avatar_url as from_avatar, fu.color as from_color,
      tu.display_name as to_name,   tu.avatar_url as to_avatar,   tu.color as to_color
    FROM wallet_transactions t
    LEFT JOIN users fu ON fu.id = t.from_user_id
    LEFT JOIN users tu ON tu.id = t.to_user_id
    WHERE t.from_user_id = ? OR t.to_user_id = ?
    ORDER BY t.created_at DESC LIMIT 50
  `).all(req.user.id, req.user.id);
  res.json(txs);
});

// POST /api/wallet/transfer
router.post('/transfer', (req, res) => {
  const { to_username, to_user_id, amount, note, currency = 'USD' } = req.body;
  if (!amount || amount <= 0) return res.status(400).json({ error: 'Invalid amount' });

  const toUser = to_user_id
    ? db.prepare('SELECT * FROM users WHERE id = ?').get(to_user_id)
    : db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE').get(to_username);

  if (!toUser) return res.status(404).json({ error: 'Recipient not found' });
  if (toUser.id === req.user.id) return res.status(400).json({ error: 'Cannot transfer to yourself' });

  const fromSettings = db.prepare('SELECT wallet_balance FROM user_settings WHERE user_id = ?').get(req.user.id);
  if (!fromSettings || fromSettings.wallet_balance < amount)
    return res.status(400).json({ error: 'Insufficient balance' });

  // Atomic transaction
  const transfer = db.transaction(() => {
    db.prepare('UPDATE user_settings SET wallet_balance = wallet_balance - ? WHERE user_id = ?').run(amount, req.user.id);
    db.prepare('UPDATE user_settings SET wallet_balance = wallet_balance + ? WHERE user_id = ?').run(amount, toUser.id);
    const tx = db.prepare(`
      INSERT INTO wallet_transactions (from_user_id, to_user_id, amount, currency, type, status, note)
      VALUES (?, ?, ?, ?, 'transfer', 'completed', ?) RETURNING *
    `).get(req.user.id, toUser.id, amount, currency, note || null);
    return tx;
  });

  const tx = transfer();
  const newBalance = db.prepare('SELECT wallet_balance FROM user_settings WHERE user_id = ?').get(req.user.id);
  res.status(201).json({ transaction: tx, new_balance: newBalance.wallet_balance });
});

// POST /api/wallet/topup — for demo/testing
router.post('/topup', (req, res) => {
  const { amount = 100 } = req.body;
  if (amount <= 0 || amount > 10000) return res.status(400).json({ error: 'Invalid amount' });

  db.prepare('UPDATE user_settings SET wallet_balance = wallet_balance + ? WHERE user_id = ?').run(amount, req.user.id);
  const tx = db.prepare(`
    INSERT INTO wallet_transactions (from_user_id, to_user_id, amount, currency, type, status, note)
    VALUES (NULL, ?, ?, 'USD', 'topup', 'completed', 'Top-up') RETURNING *
  `).get(req.user.id, amount);
  const settings = db.prepare('SELECT wallet_balance FROM user_settings WHERE user_id = ?').get(req.user.id);
  res.json({ transaction: tx, new_balance: settings.wallet_balance });
});

module.exports = router;
