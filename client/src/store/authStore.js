import { create } from 'zustand';
import { api } from '../api/client';

export const useAuthStore = create((set) => ({
  user: null, ready: false,
  init: async () => {
    if (!localStorage.getItem('token')) return set({ ready: true });
    try { const { data } = await api.get('/auth/me'); set({ user: data.user, ready: true }); }
    catch { localStorage.removeItem('token'); set({ user: null, ready: true }); }
  },
  login: async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('token', data.token); set({ user: data.user });
  },
  register: async (name, email, password) => {
    const { data } = await api.post('/auth/register', { name, email, password });
    localStorage.setItem('token', data.token); set({ user: data.user });
  },
  logout: async () => {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    localStorage.removeItem('token'); set({ user: null });
  },
}));
