import { Server } from 'socket.io';
import Board from '../models/Board.js';
import { userFromToken } from '../middleware/auth.js';
import { room } from '../services/realtime.js';
import { env } from '../config/env.js';

// boardId -> Map(userId -> { user, sockets: Map(socketId -> focused) })
const presence = new Map();

const snapshot = (boardId) => {
  const m = presence.get(boardId) || new Map();
  return [...m.values()].map(({ user, sockets }) => ({
    ...user, online: true, active: [...sockets.values()].some(Boolean),
  }));
};
const broadcast = (io, boardId) => io.to(room(boardId)).emit('presence:update', { boardId, users: snapshot(boardId) });

function leave(io, socket, boardId) {
  const m = presence.get(boardId);
  const entry = m?.get(String(socket.data.user._id));
  if (!entry) return;
  entry.sockets.delete(socket.id);
  if (!entry.sockets.size) m.delete(String(socket.data.user._id));
  if (!m.size) presence.delete(boardId);
  socket.leave(room(boardId));
  socket.data.boards.delete(boardId);
  broadcast(io, boardId);
}

export function initSockets(httpServer) {
  const io = new Server(httpServer, { cors: { origin: env.clientOrigin, credentials: true } });

  io.use(async (socket, next) => {
    const user = await userFromToken(socket.handshake.auth?.token);
    if (!user) return next(new Error('Unauthorized'));
    socket.data.user = user;
    socket.data.boards = new Set();
    next();
  });

  io.on('connection', (socket) => {
    const u = socket.data.user;
    socket.on('board:join', async ({ boardId }, ack) => {
      const b = await Board.findById(boardId);
      const ok = b && [b.owner, ...b.members].some((id) => String(id) === String(u._id));
      if (!ok) return ack?.({ ok: false, message: 'Forbidden' });
      socket.join(room(boardId));
      socket.data.boards.add(boardId);
      if (!presence.has(boardId)) presence.set(boardId, new Map());
      const m = presence.get(boardId);
      const e = m.get(String(u._id)) || { user: { _id: u._id, name: u.name, avatarUrl: u.avatarUrl }, sockets: new Map() };
      e.sockets.set(socket.id, true);
      m.set(String(u._id), e);
      broadcast(io, boardId);
      ack?.({ ok: true });
    });
    socket.on('board:leave', ({ boardId }) => leave(io, socket, boardId));
    // Tab focus/blur -> active vs away
    socket.on('presence:focus', ({ boardId, focused }) => {
      const e = presence.get(boardId)?.get(String(u._id));
      if (e?.sockets.has(socket.id)) { e.sockets.set(socket.id, !!focused); broadcast(io, boardId); }
    });
    socket.on('disconnect', () => [...socket.data.boards].forEach((b) => leave(io, socket, b)));
  });
  return io;
}
