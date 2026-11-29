import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Kanban, Loader2 } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { errMsg } from '../api/client';
import { toast } from '../store/toastStore';

export default function Login() {
  const { user, login, register } = useAuthStore();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { mode === 'login' ? await login(form.email, form.password) : await register(form.name, form.email, form.password); }
    catch (err) { toast.error(errMsg(err)); }
    finally { setBusy(false); }
  };

  return (
    <div className="flex h-full items-center justify-center bg-[radial-gradient(ellipse_at_top,#1b1233,transparent_60%)] p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-surface p-7 shadow-2xl">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gradient"><Kanban size={18} className="text-white" /></span>
          <div><h1 className="text-lg font-bold text-white">SprintBoard</h1><p className="text-xs text-slate-500">Collaborative Kanban & sprint planning</p></div>
        </div>
        {mode === 'register' && <input className="input" placeholder="Full name" value={form.name} onChange={set('name')} required />}
        <input className="input" type="email" placeholder="Email" value={form.email} onChange={set('email')} required />
        <input className="input" type="password" placeholder="Password" value={form.password} onChange={set('password')} required minLength={6} />
        <button className="btn-primary w-full" disabled={busy}>{busy && <Loader2 size={14} className="animate-spin" />}{mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <div className="flex items-center justify-between text-xs text-slate-400">
          <button type="button" className="hover:text-white" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create an account' : 'Have an account? Sign in'}</button>
          <button type="button" className="hover:text-white" onClick={() => { setMode('login'); setForm({ name: '', email: 'asha@demo.dev', password: 'password123' }); }}>Fill demo login</button>
        </div>
      </form>
    </div>
  );
}
