const router = require('express').Router();
const db = require('../db/database');
router.get('/', (req, res) => {
  const apps = db.prepare('SELECT * FROM mini_apps WHERE is_active = 1 ORDER BY is_featured DESC, install_count DESC').all();
  res.json(apps);
});
router.get('/featured', (req, res) => {
  const apps = db.prepare('SELECT * FROM mini_apps WHERE is_featured = 1 AND is_active = 1').all();
  res.json(apps);
});
router.post('/:id/open', (req, res) => {
  db.prepare('UPDATE mini_apps SET install_count = install_count + 1 WHERE id = ?').run(req.params.id);
  const app = db.prepare('SELECT * FROM mini_apps WHERE id = ?').get(req.params.id);
  res.json(app || { error: 'Not found' });
});
module.exports = router;
