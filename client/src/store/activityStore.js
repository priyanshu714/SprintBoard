import { create } from 'zustand';
import { api, errMsg } from '../api/client';
import { toast } from './toastStore';

const matches = (e, f) => (!f.actionType || e.actionType === f.actionType) && (!f.actor || String(e.actor.id) === f.actor);

export const useActivityStore = create((set, get) => ({
  items: [], nextCursor: null, loading: false, filters: { actionType: '', actor: '' },
  latest: null, // most recent live entry — card modal listens to this for per-card history
  async load(boardId, reset = false) {
    const { filters, nextCursor, items } = get();
    if (get().loading) return;
    set({ loading: true });
    try {
      const params = { limit: 25 };
      if (filters.actionType) params.actionType = filters.actionType;
      if (filters.actor) params.actor = filters.actor;
      if (!reset && nextCursor) params.cursor = nextCursor;
      const { data } = await api.get(`/boards/${boardId}/activity`, { params });
      set({ items: reset ? data.items : [...items, ...data.items], nextCursor: data.nextCursor, loading: false });
    } catch (e) { set({ loading: false }); toast.error(`Could not load activity: ${errMsg(e)}`); }
  },
  setFilter(boardId, patch) { set((s) => ({ filters: { ...s.filters, ...patch }, items: [], nextCursor: null })); setTimeout(() => get().load(boardId, true), 0); },
  prepend(entry) {
    set((s) => ({
      latest: entry,
      items: matches(entry, s.filters) && !s.items.some((i) => i._id === entry._id) ? [entry, ...s.items] : s.items,
    }));
  },
  reset: () => set({ items: [], nextCursor: null, latest: null, filters: { actionType: '', actor: '' } }),
}));
