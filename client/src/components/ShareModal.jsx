import { useState } from 'react';
import { Trash2, UserPlus, X } from 'lucide-react';
import { useBoardStore } from '../store/boardStore';
import { useAuthStore } from '../store/authStore';
import Avatar from './Avatar';

export default function ShareModal({ onClose }) {
  const board = useBoardStore((s) => s.board);
  const { addMember, removeMember } = useBoardStore();
  const me = useAuthStore((s) => s.user);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const isOwner = String(board.owner) === me._id;

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    if (await addMember(email.trim().toLowerCase())) setEmail('');
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-white">Board members</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X size={18} /></button>
        </div>
        {isOwner ? (
          <form onSubmit={submit} className="mb-4 flex gap-2">
            <input className="input" type="email" placeholder="Invite by email (must be registered)" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button className="btn-primary" disabled={busy}><UserPlus size={14} /> Add</button>
          </form>
        ) : <p className="mb-4 text-xs text-slate-500">Only the board owner can add or remove members.</p>}
        <ul className="space-y-1.5">
          {board.members.map((m) => (
            <li key={m._id} className="flex items-center gap-2.5 rounded-lg border border-line bg-card px-3 py-2">
              <Avatar user={m} size={28} />
              <div className="min-w-0 flex-1"><p className="truncate text-sm text-white">{m.name}</p><p className="truncate text-xs text-slate-500">{m.email}</p></div>
              {String(board.owner) === m._id
                ? <span className="rounded bg-brand/20 px-1.5 py-0.5 text-[10px] font-semibold text-brand">OWNER</span>
                : isOwner && <button onClick={() => removeMember(m._id)} className="text-slate-500 hover:text-red-400" title="Remove"><Trash2 size={14} /></button>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
