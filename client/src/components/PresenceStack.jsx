import { usePresenceStore } from '../store/presenceStore';
import Avatar from './Avatar';

export default function PresenceStack({ connected }) {
  const users = usePresenceStore((s) => s.users);
  const shown = users.slice(0, 4);
  return (
    <div className="flex items-center gap-3">
      <span className="flex items-center gap-1.5 text-xs text-slate-400" title={connected ? 'Live connection active' : 'Reconnecting…'}>
        <span className={`h-2 w-2 rounded-full ${connected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-red-500'}`} />
        {connected ? `${users.length} online` : 'Offline'}
      </span>
      <div className="flex -space-x-2">
        {shown.map((u) => (
          <div key={u._id} className="relative" title={`${u.name} — ${u.active ? 'active' : 'away'}`}>
            <Avatar user={u} size={28} ring="ring-2 ring-canvas" />
            <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-canvas ${u.active ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          </div>
        ))}
        {users.length > shown.length && (
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-card text-[10px] font-semibold ring-2 ring-canvas">+{users.length - shown.length}</span>
        )}
      </div>
    </div>
  );
}
