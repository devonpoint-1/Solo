// ============================================================
//  Socket.IO Service — Real-time Communication
//  Events: message, typing, call, read_receipt, online_status
// ============================================================
const jwt = require('jsonwebtoken');
const db  = require('../db/database');

const SECRET   = process.env.JWT_SECRET || 'solo-chat-secret-change-in-production';
const onlineMap = new Map(); // userId -> Set<socketId>

function socketHandler(io, db) {

  // ── AUTH MIDDLEWARE ──
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) return next(new Error('Unauthorized'));
    try {
      const payload = jwt.verify(token, SECRET);
      const user    = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id);
      if (!user) return next(new Error('User not found'));
      socket.user = user;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const uid = socket.user.id;
    console.log(`[Socket] Connected: ${socket.user.username} (${socket.id})`);

    // Track online
    if (!onlineMap.has(uid)) onlineMap.set(uid, new Set());
    onlineMap.get(uid).add(socket.id);
    db.prepare('UPDATE users SET is_online = 1 WHERE id = ?').run(uid);
    io.emit('user_online', { user_id: uid, online: true });

    // Join conversation rooms
    const convs = db.prepare(`
      SELECT conversation_id FROM conversation_participants WHERE user_id = ?
    `).all(uid);
    convs.forEach(c => socket.join(`conv:${c.conversation_id}`));

    // ── NEW MESSAGE ──
    socket.on('message:send', (data, ack) => {
      try {
        const { conversation_id, type = 'text', content, media_url, media_name,
                media_size, reply_to_id, is_forwarded } = data;

        const member = db.prepare('SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ?')
          .get(conversation_id, uid);
        if (!member) return ack?.({ error: 'Not a member' });

        const msg = db.prepare(`
          INSERT INTO messages (conversation_id, sender_id, type, content, media_url,
            media_name, media_size, reply_to_id, is_forwarded)
          VALUES (?,?,?,?,?,?,?,?,?) RETURNING *
        `).get(conversation_id, uid, type, content || null, media_url || null,
               media_name || null, media_size || null, reply_to_id || null, is_forwarded ? 1 : 0);

        db.prepare('UPDATE conversations SET last_message_at = unixepoch() WHERE id = ?').run(conversation_id);
        db.prepare('UPDATE conversation_participants SET unread_count = unread_count + 1 WHERE conversation_id = ? AND user_id != ?')
          .run(conversation_id, uid);

        const sender = { id: uid, display_name: socket.user.display_name, color: socket.user.color, avatar_url: socket.user.avatar_url };
        io.to(`conv:${conversation_id}`).emit('message:new', { ...msg, sender });
        ack?.({ success: true, message: msg });
      } catch (e) {
        console.error('[Socket] message:send error:', e.message);
        ack?.({ error: 'Failed to send message' });
      }
    });

    // ── TYPING ──
    socket.on('typing:start', ({ conversation_id }) => {
      socket.to(`conv:${conversation_id}`).emit('typing:start', {
        user_id: uid, display_name: socket.user.display_name, conversation_id
      });
    });
    socket.on('typing:stop', ({ conversation_id }) => {
      socket.to(`conv:${conversation_id}`).emit('typing:stop', { user_id: uid, conversation_id });
    });

    // ── READ RECEIPT ──
    socket.on('message:read', ({ conversation_id, message_ids }) => {
      (message_ids || []).forEach(mid => {
        db.prepare('INSERT OR REPLACE INTO message_status (message_id, user_id, status) VALUES (?,?,\'read\')')
          .run(mid, uid);
      });
      db.prepare('UPDATE conversation_participants SET unread_count = 0 WHERE conversation_id = ? AND user_id = ?')
        .run(conversation_id, uid);
      socket.to(`conv:${conversation_id}`).emit('message:read', { user_id: uid, message_ids, conversation_id });
    });

    // ── MESSAGE REACTION ──
    socket.on('message:react', ({ message_id, emoji, conversation_id }) => {
      const msg = db.prepare('SELECT reactions FROM messages WHERE id = ?').get(message_id);
      if (!msg) return;
      let rxns = {};
      try { rxns = JSON.parse(msg.reactions || '{}'); } catch {}
      if (rxns[uid] === emoji) delete rxns[uid];
      else rxns[uid] = emoji;
      db.prepare('UPDATE messages SET reactions = ? WHERE id = ?').run(JSON.stringify(rxns), message_id);
      io.to(`conv:${conversation_id}`).emit('message:react', { message_id, reactions: rxns, user_id: uid });
    });

    // ── CALL SIGNALING ──
    socket.on('call:invite', ({ callee_id, type, offer }) => {
      const calleeSocketIds = [...(onlineMap.get(callee_id) || [])];
      calleeSocketIds.forEach(sid => {
        io.to(sid).emit('call:incoming', {
          caller_id: uid,
          caller_name: socket.user.display_name,
          caller_color: socket.user.color,
          type, offer
        });
      });
    });
    socket.on('call:answer', ({ caller_id, answer }) => {
      const callerSockets = [...(onlineMap.get(caller_id) || [])];
      callerSockets.forEach(sid => io.to(sid).emit('call:answered', { callee_id: uid, answer }));
    });
    socket.on('call:ice', ({ peer_id, candidate }) => {
      const peerSockets = [...(onlineMap.get(peer_id) || [])];
      peerSockets.forEach(sid => io.to(sid).emit('call:ice', { from: uid, candidate }));
    });
    socket.on('call:end', ({ peer_id }) => {
      const peerSockets = [...(onlineMap.get(peer_id) || [])];
      peerSockets.forEach(sid => io.to(sid).emit('call:ended', { from: uid }));
    });
    socket.on('call:decline', ({ caller_id }) => {
      const callerSockets = [...(onlineMap.get(caller_id) || [])];
      callerSockets.forEach(sid => io.to(sid).emit('call:declined', { from: uid }));
    });

    // ── WALLET TRANSFER NOTIFICATION ──
    socket.on('wallet:transfer', ({ to_user_id, amount, currency }) => {
      const toSockets = [...(onlineMap.get(to_user_id) || [])];
      toSockets.forEach(sid => io.to(sid).emit('wallet:received', {
        from_id: uid, from_name: socket.user.display_name, amount, currency
      }));
    });

    // ── STATUS UPDATE ──
    socket.on('status:update', ({ status_text }) => {
      db.prepare('UPDATE users SET status_text = ? WHERE id = ?').run(status_text, uid);
      io.emit('user:status', { user_id: uid, status_text });
    });

    // ── DISCONNECT ──
    socket.on('disconnect', () => {
      const sockets = onlineMap.get(uid);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineMap.delete(uid);
          db.prepare('UPDATE users SET is_online = 0, last_seen = unixepoch() WHERE id = ?').run(uid);
          io.emit('user_online', { user_id: uid, online: false, last_seen: Math.floor(Date.now() / 1000) });
        }
      }
      console.log(`[Socket] Disconnected: ${socket.user.username}`);
    });
  });
}

module.exports = { socketHandler };
