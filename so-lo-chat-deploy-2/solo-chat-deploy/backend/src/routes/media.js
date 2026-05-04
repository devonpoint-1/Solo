const router = require('express').Router();
const multer = require('multer');
const path   = require('path');
const fs     = require('fs');

const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(uploadDir, req.user.id);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext  = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = /\.(jpg|jpeg|png|gif|webp|mp4|webm|mp3|ogg|pdf|doc|docx|zip)$/i.test(file.originalname);
    ok ? cb(null, true) : cb(new Error('File type not allowed'));
  }
});

router.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file' });
  const base = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3001}`;
  const url  = `${base}/uploads/${req.user.id}/${req.file.filename}`;
  res.json({ url, size: req.file.size, name: req.file.originalname, type: req.file.mimetype });
});

module.exports = router;
