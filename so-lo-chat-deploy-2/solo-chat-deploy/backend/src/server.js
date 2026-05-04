// ============================================================
//  so-lo-chat — Main Server
//  Production-ready Express + Socket.IO
// ============================================================
require('dotenv').config();

const express    = require('express');
const http       = require('http');
const { Server } = require('socket.io');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const compression= require('compression');
const path       = require('path');

const db         = require('./db/database');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const convRoutes = require('./routes/conversations');
const msgRoutes  = require('./routes/messages');
const walletRoutes = require('./routes/wallet');
const callRoutes = require('./routes/calls');
const miniRoutes = require('./routes/mini');
const mediaRoutes= require('./routes/media');
const { socketHandler } = require('./services/socket');
const { authMiddleware } = require('./middleware/auth');
const { rateLimiter } = require('./middleware/rateLimit');

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || '*',
    methods: ['GET', 'POST']
  },
  maxHttpBufferSize: 5e6 // 5MB for media
});

const PORT = process.env.PORT || 3001;

// ── MIDDLEWARE ──
app.use(helmet({
  contentSecurityPolicy: false, // handled by nginx
  crossOriginEmbedderPolicy: false
}));
app.use(compression());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || '*' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── STATIC FILES ──
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use('/static', express.static(path.join(__dirname, '../../frontend')));

// ── RATE LIMITING ──
app.use('/api/auth', rateLimiter.auth);
app.use('/api', rateLimiter.api);

// ── API ROUTES ──
app.use('/api/auth',          authRoutes);
app.use('/api/users',         authMiddleware, userRoutes);
app.use('/api/conversations', authMiddleware, convRoutes);
app.use('/api/messages',      authMiddleware, msgRoutes);
app.use('/api/wallet',        authMiddleware, walletRoutes);
app.use('/api/calls',         authMiddleware, callRoutes);
app.use('/api/mini',          miniRoutes);
app.use('/api/media',         authMiddleware, mediaRoutes);

// ── HEALTH CHECK ──
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    version: '1.0.0',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// ── SERVE FRONTEND (SPA) ──
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../../frontend/index.html'));
});

// ── ERROR HANDLER ──
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message
  });
});

// ── SOCKET.IO ──
socketHandler(io, db);

// ── START ──
db.prepare(`CREATE TABLE IF NOT EXISTS _init (id INTEGER PRIMARY KEY)`).run();
server.listen(PORT, () => {
  console.log(`\n🚀 so-lo-chat running on port ${PORT}`);
  console.log(`📡 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 http://localhost:${PORT}\n`);
});

module.exports = { app, server, io };
