import { forwardRef } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CalendarClock, MessageSquare } from 'lucide-react';
import { useBoardStore } from '../store/boardStore';
import { dueState } from '../lib/filters';
import Avatar from './Avatar';

export const PRIORITY = {
  low: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
  medium: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  high: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  urgent: 'bg-rose-500/25 text-rose-300 border-rose-500/50',
};
const DUE = { overdue: 'bg-red-500/20 text-red-300', today: 'bg-amber-500/20 text-amber-300', soon: 'bg-sky-500/15 text-sky-300', later: 'bg-slate-500/15 text-slate-400' };

export const CardView = forwardRef(function CardView({ card, onOpen, style, dragging, overlay, ...rest }, ref) {
  const board = useBoardStore((s) => s.board);
  const labels = (board?.labels || []).filter((l) => card.labels.includes(l.id));
  const people = (board?.members || []).filter((m) => card.assignees.includes(m._id));
  const due = dueState(card.dueDate);
  const pending = String(card._id).startsWith('tmp-');
  return (
    <div
      ref={ref} style={style} {...rest} onClick={() => !dragging && !pending && onOpen?.(card._id)}
      className={`group cursor-grab rounded-lg border border-line bg-card p-3 shadow-sm transition hover:border-brand/60 active:cursor-grabbing
        ${dragging ? 'opacity-30' : ''} ${overlay ? 'rotate-2 border-brand shadow-2xl shadow-brand/30' : ''} ${pending ? 'opacity-60' : ''}`}
    >
      {labels.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {labels.map((l) => <span key={l.id} className="rounded px-1.5 py-0.5 text-[10px] font-semibold" style={{ background: `${l.color}33`, color: l.color }}>{l.name}</span>)}
        </div>
      )}
      <p className="text-sm font-medium leading-snug text-slate-100">{card.title}</p>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${PRIORITY[card.priority]}`}>{card.priority}</span>
          {card.dueDate && (
            <span className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium ${DUE[due]}`}>
              <CalendarClock size={10} />{new Date(card.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </span>
          )}
          {card.comments.length > 0 && <span className="flex items-center gap-0.5 text-[11px] text-slate-400"><MessageSquare size={11} />{card.comments.length}</span>}
        </div>
        <div className="flex -space-x-1.5">{people.map((p) => <Avatar key={p._id} user={p} size={20} ring="ring-2 ring-card" />)}</div>
      </div>
    </div>
  );
});

export default function CardItem({ card, onOpen }) {
  const pending = String(card._id).startsWith('tmp-');
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: card._id, data: { type: 'card' }, disabled: pending });
  return (
    <CardView ref={setNodeRef} card={card} onOpen={onOpen} dragging={isDragging}
      style={{ transform: CSS.Transform.toString(transform), transition }} {...attributes} {...listeners} />
  );
}
