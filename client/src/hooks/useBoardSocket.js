import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '../api/client';
import { useBoardStore } from '../store/boardStore';
import { useActivityStore } from '../store/activityStore';
import { usePresenceStore } from '../store/presenceStore';
import { toast } from '../store/toastStore';

const EVENTS = ['card:created', 'card:updated', 'card:moved', 'card:deleted', 'comment:added', 'list:created', 'list:reordered', 'member:added', 'member:removed'];

export function useBoardSocket(boardId) {
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!boardId) return;
    const socket = io(SOCKET_URL, { auth: { token: localStorage.getItem('token') }, transports: ['websocket', 'polling'] });
    let hadConnection = false;

    const focused = () => document.visibilityState === 'visible' && document.hasFocus();
    const sendFocus = () => socket.emit('presence:focus', { boardId, focused: focused() });

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('board:join', { boardId }, (res) => { if (!res?.ok) toast.error(`Live updates unavailable: ${res?.message || 'join failed'}`); else sendFocus(); });
      // After a reconnect we may have missed events: refetch quietly.
      if (hadConnection) useBoardStore.getState().load(boardId, { silent: true });
      hadConnection = true;
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', (err) => { setConnected(false); toast.error(`Live connection failed: ${err.message}`); });

    EVENTS.forEach((ev) => socket.on(ev, (p) => useBoardStore.getState().handleSocket(ev, p)));
    // Activity entries are server-authored, so even our own are applied.
    socket.on('activity:new', ({ entry }) => useActivityStore.getState().prepend(entry));
    socket.on('presence:update', ({ boardId: b, users }) => { if (b === boardId) usePresenceStore.getState().set(users); });

    window.addEventListener('focus', sendFocus);
    window.addEventListener('blur', sendFocus);
    document.addEventListener('visibilitychange', sendFocus);

    return () => {
      window.removeEventListener('focus', sendFocus);
      window.removeEventListener('blur', sendFocus);
      document.removeEventListener('visibilitychange', sendFocus);
      socket.emit('board:leave', { boardId });
      socket.disconnect();
      usePresenceStore.getState().clear();
      setConnected(false);
    };
  }, [boardId]);

  return connected;
}
