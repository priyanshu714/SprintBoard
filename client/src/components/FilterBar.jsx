import { useEffect, useRef, useState } from 'react';
import { CalendarClock, ChevronDown, Search, Tag, Users, X } from 'lucide-react';
import { useFilterStore } from '../store/filterStore';
import { useBoardStore } from '../store/boardStore';
import { DUE_PRESETS, isFiltering } from '../lib/filters';
import Avatar from './Avatar';

function Menu({ icon: Icon, label, count, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} className={`btn ${count ? 'border-brand/70 text-white' : ''}`}>
        <Icon size={14} /> {label}
        {count > 0 && <span className="rounded-full bg-brand-gradient px-1.5 text-[10px] font-bold">{count}</span>}
        <ChevronDown size={12} />
      </button>
      {open && <div className="absolute left-0 top-full z-30 mt-1 max-h-72 w-56 overflow-auto rounded-lg border border-line bg-surface p-1 shadow-2xl">{children}</div>}
    </div>
  );
}
const Row = ({ active, onClick, children }) => (
  <button onClick={onClick} className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-card ${active ? 'text-white' : 'text-slate-400'}`}>
    <span className={`flex h-4 w-4 items-center justify-center rounded border ${active ? 'border-brand bg-brand' : 'border-line'}`}>{active && '✓'}</span>
    {children}
  </button>
);

export default function FilterBar({ totalMatches, totalCards }) {
  const f = useFilterStore();
  const board = useBoardStore((s) => s.board);
  const active = isFiltering(f);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
        <input className="input !w-56 !py-1.5 pl-8" placeholder="Search title or description…" value={f.q} onChange={(e) => f.setQ(e.target.value)} />
      </div>
      <Menu icon={Users} label="Assignee" count={f.assignees.length}>
        {board?.members.map((m) => (
          <Row key={m._id} active={f.assignees.includes(m._id)} onClick={() => f.toggleAssignee(m._id)}><Avatar user={m} size={18} /> {m.name}</Row>
        ))}
      </Menu>
      <Menu icon={Tag} label="Label" count={f.labels.length}>
        {board?.labels.map((l) => (
          <Row key={l.id} active={f.labels.includes(l.id)} onClick={() => f.toggleLabel(l.id)}>
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} /> {l.name}
          </Row>
        ))}
      </Menu>
      <Menu icon={CalendarClock} label={DUE_PRESETS.find((d) => d.id === f.due)?.label || 'Due date'} count={0}>
        {DUE_PRESETS.map((d) => <Row key={d.id} active={f.due === d.id} onClick={() => f.setDue(d.id)}>{d.label}</Row>)}
      </Menu>
      {active && (
        <>
          <button onClick={f.clear} className="btn !border-red-500/40 !text-red-300"><X size={14} /> Clear filters</button>
          <span className="text-xs text-slate-400">{totalMatches} of {totalCards} cards match</span>
        </>
      )}
    </div>
  );
}
