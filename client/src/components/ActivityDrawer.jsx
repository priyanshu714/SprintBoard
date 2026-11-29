import { useEffect } from 'react';
import { Loader2, X } from 'lucide-react';
import { useActivityStore } from '../store/activityStore';
import { useBoardStore } from '../store/boardStore';
import { ACTION_META } from '../lib/activity';
import { exactTime, relTime, useNow } from '../lib/time';
import Avatar from './Avatar';

export function ActivityItem({ entry, now }) {
  const meta = ACTION_META[entry.actionType];
  return (
    <li className="flex gap-2.5 rounded-lg border border-line bg-card/60 p-2.5">
      <Avatar user={entry.actor} size={26} />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-slate-200"><span className="font-semibold text-white">{entry.actor.name}</span> <span className="text-slate-400">{entry.summary.replace(/^(\w)/, (c) => c.toLowerCase())}</span></p>
        <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
          <span className={`rounded px-1.5 py-0.5 font-medium ${meta?.color}`}>{meta?.label}</span>
          <time title={exactTime(entry.createdAt)}>{relTime(entry.createdAt, now)} · {exactTime(entry.createdAt)}</time>
        </div>
      </div>
    </li>
  );
}

export default function ActivityDrawer({ boardId, onClose }) {
  const { items, nextCursor, loading, filters, load, setFilter } = useActivityStore();
  const members = useBoardStore((s) => s.board?.members || []);
  const now = useNow();

  useEffect(() => { load(boardId, true); }, [boardId]); // eslint-disable-line

  return (
    <aside className="fixed inset-y-0 right-0 z-40 flex w-[400px] max-w-full flex-col border-l border-line bg-surface shadow-2xl">
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-white">Activity</h2>
          <p className="text-[11px] text-slate-500">Immutable audit trail · live</p>
        </div>
        <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-card hover:text-white"><X size={18} /></button>
      </header>
      <div className="flex gap-2 border-b border-line p-3">
        <select className="input !py-1.5" value={filters.actionType} onChange={(e) => setFilter(boardId, { actionType: e.target.value })}>
          <option value="">All actions</option>
          {Object.entries(ACTION_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select className="input !py-1.5" value={filters.actor} onChange={(e) => setFilter(boardId, { actor: e.target.value })}>
          <option value="">Everyone</option>
          {members.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
        </select>
      </div>
      <ul className="flex-1 space-y-2 overflow-y-auto p-3">
        {items.map((e) => <ActivityItem key={e._id} entry={e} now={now} />)}
        {!loading && items.length === 0 && <li className="py-10 text-center text-sm text-slate-500">No activity matches.</li>}
        {loading && <li className="flex justify-center py-4 text-slate-400"><Loader2 className="animate-spin" size={18} /></li>}
        {nextCursor && !loading && <li><button className="btn w-full" onClick={() => load(boardId)}>Load more</button></li>}
      </ul>
    </aside>
  );
}
