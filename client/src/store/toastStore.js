import { create } from 'zustand';
export const useToastStore = create((set) => ({
  toasts: [],
  push: (type, message) => {
    const id = Math.random().toString(36).slice(2);
    set((s) => ({ toasts: [...s.toasts, { id, type, message }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 5000);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
export const toast = {
  error: (m) => useToastStore.getState().push('error', m),
  success: (m) => useToastStore.getState().push('success', m),
  info: (m) => useToastStore.getState().push('info', m),
};
