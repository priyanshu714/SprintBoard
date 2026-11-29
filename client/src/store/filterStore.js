import { create } from 'zustand';
const empty = { q: '', assignees: [], labels: [], due: '', serverIds: null };
const toggle = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
export const useFilterStore = create((set) => ({
  ...empty,
  setQ: (q) => set({ q }),
  setServerIds: (serverIds) => set({ serverIds }),
  toggleAssignee: (id) => set((s) => ({ assignees: toggle(s.assignees, id) })),
  toggleLabel: (id) => set((s) => ({ labels: toggle(s.labels, id) })),
  setDue: (due) => set((s) => ({ due: s.due === due ? '' : due })),
  clear: () => set({ ...empty }),
}));
