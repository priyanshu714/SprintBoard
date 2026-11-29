import { create } from 'zustand';
export const usePresenceStore = create((set) => ({ users: [], set: (users) => set({ users }), clear: () => set({ users: [] }) }));
