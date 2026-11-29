import { create } from 'zustand';
import { api, errMsg } from '../api/client';
import { toast } from './toastStore';
import { useAuthStore } from './authStore';
import { uid } from '../lib/uid';
import { byPosition } from '../lib/position';

/**
 * Optimistic mutation pattern
 * 1. capture ONLY the affected slice (prev values) — never the whole board, so concurrent
 *    remote updates to other cards are not clobbered by a rollback
 * 2. apply() immediately
 * 3. send request with a clientMutationId
 * 4. on failure: rollback() that slice, toast the reason, resync from the server when state may be stale
 */
const own = new Set(); // clientMutationIds issued by this tab; their socket echoes are ignored
const markOwn = (id) => { own.add(id); setTimeout(() => own.delete(id), 30000); };

const upsert = (arr, item) =>
  arr.some((x) => x._id === item._id) ? arr.map((x) => (x._id === item._id ? { ...x, ...item } : x)) : [...arr, item];
const patchPositions = (arr, list) => {
  if (!list?.length) return arr;
  const m = new Map(list.map((x) => [String(x._id), x.position]));
  return arr.map((x) => (m.has(x._id) ? { ...x, position: m.get(x._id) } : x));
};
const lastPos = (arr) => (arr.length ? Math.max(...arr.map((x) => x.position)) + 1000 : 1000);

export const useBoardStore = create((set, get) => {
  const bid = () => get().boardId;

  async function mutate({ label, apply, rollback, request, onSuccess }) {
    const id = uid();
    markOwn(id);
    apply();
    try {
      const { data } = await request(id);
      onSuccess?.(data);
      return data;
    } catch (e) {
      rollback();
      toast.error(`${label}: ${errMsg(e)}`);
      const s = e.response?.status;
      if (!e.response || s >= 500 || s === 404 || s === 409) get().load(bid(), { silent: true });
      return null;
    }
  }

  return {
    boardId: null, board: null, lists: [], cards: [], status: 'idle', error: null,

    async load(boardId, { silent = false } = {}) {
      if (!silent) set({ status: 'loading', boardId, error: null });
      try {
        const { data } = await api.get(`/boards/${boardId}`);
        set({ boardId, board: data.board, lists: data.lists, cards: data.cards, status: 'ready' });
      } catch (e) {
        if (silent) toast.error(`Resync failed: ${errMsg(e)}`);
        else set({ status: 'error', error: errMsg(e) });
      }
    },
    reset: () => set({ boardId: null, board: null, lists: [], cards: [], status: 'idle', error: null }),

    // ---------- cards ----------
    createCard(listId, title) {
      const user = useAuthStore.getState().user;
      const tmpId = `tmp-${uid()}`;
      const position = lastPos(get().cards.filter((c) => c.listId === listId));
      const temp = { _id: tmpId, boardId: bid(), listId, title, description: '', position, labels: [], assignees: [],
        dueDate: null, priority: 'medium', comments: [], createdBy: user._id, updatedAt: new Date().toISOString() };
      return mutate({
        label: 'Could not create card',
        apply: () => set((s) => ({ cards: [...s.cards, temp] })),
        rollback: () => set((s) => ({ cards: s.cards.filter((c) => c._id !== tmpId) })),
        request: (id) => api.post(`/boards/${bid()}/cards`, { listId, title, position, clientMutationId: id }),
        onSuccess: (d) => set((s) => ({ cards: s.cards.map((c) => (c._id === tmpId ? d.card : c)) })),
      });
    },

    updateCard(cardId, changes) {
      const card = get().cards.find((c) => c._id === cardId);
      if (!card) return;
      const prev = Object.fromEntries(Object.keys(changes).map((k) => [k, card[k]]));
      return mutate({
        label: 'Could not save changes',
        apply: () => set((s) => ({ cards: s.cards.map((c) => (c._id === cardId ? { ...c, ...changes } : c)) })),
        rollback: () => set((s) => ({ cards: s.cards.map((c) => (c._id === cardId ? { ...c, ...prev } : c)) })),
        request: (id) => api.patch(`/boards/${bid()}/cards/${cardId}`, { ...changes, clientMutationId: id }),
        onSuccess: (d) => set((s) => ({ cards: s.cards.map((c) => (c._id === cardId ? { ...c, updatedAt: d.card.updatedAt } : c)) })),
      });
    },

    // Visual-only preview while dragging across columns (no network)
    previewMove: (cardId, listId, position) =>
      set((s) => ({ cards: s.cards.map((c) => (c._id === cardId ? { ...c, listId, position } : c)) })),
    restoreCard: (cardId, prev) =>
      set((s) => ({ cards: s.cards.map((c) => (c._id === cardId ? { ...c, ...prev } : c)) })),

    moveCard(cardId, listId, position, prev) {
      return mutate({
        label: 'Could not move card',
        apply: () => get().previewMove(cardId, listId, position),
        rollback: () => get().restoreCard(cardId, prev),
        request: (id) => api.patch(`/boards/${bid()}/cards/${cardId}/move`, { listId, position, clientMutationId: id }),
        onSuccess: (d) => set((s) => ({ cards: patchPositions(s.cards, d.rebalanced) })),
      });
    },

    deleteCard(cardId) {
      const card = get().cards.find((c) => c._id === cardId);
      if (!card) return;
      return mutate({
        label: 'Could not delete card',
        apply: () => set((s) => ({ cards: s.cards.filter((c) => c._id !== cardId) })),
        rollback: () => set((s) => ({ cards: upsert(s.cards, card) })),
        request: (id) => api.delete(`/boards/${bid()}/cards/${cardId}`, { params: { clientMutationId: id } }),
      });
    },

    addComment(cardId, text) {
      const user = useAuthStore.getState().user;
      const comment = { id: uid(), author: user._id, text, createdAt: new Date().toISOString(), pending: true };
      return mutate({
        label: 'Could not post comment',
        apply: () => set((s) => ({ cards: s.cards.map((c) => (c._id === cardId ? { ...c, comments: [...c.comments, comment] } : c)) })),
        rollback: () => set((s) => ({ cards: s.cards.map((c) => (c._id === cardId ? { ...c, comments: c.comments.filter((m) => m.id !== comment.id) } : c)) })),
        request: (id) => api.post(`/boards/${bid()}/cards/${cardId}/comments`, { id: comment.id, text, clientMutationId: id }),
        onSuccess: (d) => set((s) => ({ cards: s.cards.map((c) => (c._id === cardId ? { ...c, comments: c.comments.map((m) => (m.id === comment.id ? d.comment : m)) } : c)) })),
      });
    },

    // ---------- lists ----------
    createList(title) {
      const tmpId = `tmp-${uid()}`;
      const position = lastPos(get().lists);
      return mutate({
        label: 'Could not create list',
        apply: () => set((s) => ({ lists: [...s.lists, { _id: tmpId, boardId: bid(), title, position }] })),
        rollback: () => set((s) => ({ lists: s.lists.filter((l) => l._id !== tmpId) })),
        request: (id) => api.post(`/boards/${bid()}/lists`, { title, position, clientMutationId: id }),
        onSuccess: (d) => set((s) => ({ lists: s.lists.map((l) => (l._id === tmpId ? d.list : l)) })),
      });
    },
    moveList(listId, position, prev) {
      return mutate({
        label: 'Could not reorder list',
        apply: () => set((s) => ({ lists: s.lists.map((l) => (l._id === listId ? { ...l, position } : l)) })),
        rollback: () => set((s) => ({ lists: s.lists.map((l) => (l._id === listId ? { ...l, ...prev } : l)) })),
        request: (id) => api.patch(`/boards/${bid()}/lists/${listId}/move`, { position, clientMutationId: id }),
        onSuccess: (d) => set((s) => ({ lists: patchPositions(s.lists, d.rebalanced) })),
      });
    },

    // ---------- members (server-validated, so not optimistic) ----------
    async addMember(email) {
      try {
        const { data } = await api.post(`/boards/${bid()}/members`, { email });
        set((s) => ({ board: s.board.members.some((m) => m._id === data.user._id) ? s.board : { ...s.board, members: [...s.board.members, data.user] } }));
        toast.success(`${data.user.name} added to the board`);
        return true;
      } catch (e) { toast.error(errMsg(e)); return false; }
    },
    async removeMember(userId) {
      try {
        await api.delete(`/boards/${bid()}/members/${userId}`);
        set((s) => ({ board: { ...s.board, members: s.board.members.filter((m) => m._id !== userId) } }));
      } catch (e) { toast.error(errMsg(e)); }
    },

    // ---------- socket events from other users ----------
    handleSocket(event, p) {
      const isOwn = !!p.clientMutationId && own.has(p.clientMutationId);
      switch (event) {
        case 'card:created': if (!isOwn) set((s) => ({ cards: upsert(s.cards, p.card) })); break;
        case 'card:updated': if (!isOwn) set((s) => ({ cards: upsert(s.cards, p.card) })); break;
        case 'card:moved':
          set((s) => ({ cards: patchPositions(isOwn ? s.cards : upsert(s.cards, p.card), p.rebalanced) })); break;
        case 'card:deleted': if (!isOwn) set((s) => ({ cards: s.cards.filter((c) => c._id !== p.cardId) })); break;
        case 'comment:added':
          if (!isOwn) set((s) => ({ cards: s.cards.map((c) => (c._id === p.cardId && !c.comments.some((m) => m.id === p.comment.id) ? { ...c, comments: [...c.comments, p.comment] } : c)) }));
          break;
        case 'list:created': if (!isOwn) set((s) => ({ lists: upsert(s.lists, p.list) })); break;
        case 'list:reordered':
          set((s) => ({ lists: patchPositions(isOwn ? s.lists : upsert(s.lists, p.list), p.rebalanced) })); break;
        case 'member:added':
          set((s) => ({ board: s.board.members.some((m) => m._id === p.user._id) ? s.board : { ...s.board, members: [...s.board.members, p.user] } })); break;
        case 'member:removed':
          if (p.userId === useAuthStore.getState().user._id) set({ status: 'error', error: 'You were removed from this board' });
          else set((s) => ({ board: { ...s.board, members: s.board.members.filter((m) => m._id !== p.userId) } }));
          break;
        default: break;
      }
    },
  };
});

export const sortedLists = (lists) => [...lists].sort(byPosition);
