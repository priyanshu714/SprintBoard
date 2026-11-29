import { useState } from 'react';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Plus } from 'lucide-react';
import CardItem from './CardItem';
import { useBoardStore } from '../store/boardStore';

export default function Column({ list, cards, totalCount, filtering, onOpen }) {
  const createCard = useBoardStore((s) => s.createCard);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: list._id, data: { type: 'list' } });

  const over = list.wipLimit && totalCount > list.wipLimit;
  const submit = (e) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    createCard(list._id, t);
    setTitle('');
  };

  return (
    <section ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex max-h-full w-72 shrink-0 flex-col rounded-xl border bg-surface ${over ? 'border-red-500/60' : 'border-line'} ${isDragging ? 'opacity-40' : ''}`}>
      <header className="flex items-center gap-1.5 px-2.5 py-2.5">
        <button {...attributes} {...listeners} className="cursor-grab text-slate-500 hover:text-slate-300 active:cursor-grabbing" aria-label="Drag column"><GripVertical size={16} /></button>
        <h3 className="flex-1 truncate text-sm font-semibold text-slate-100">{list.title}</h3>
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${over ? 'bg-red-500/20 text-red-300' : 'bg-card text-slate-400'}`} title={list.wipLimit ? `WIP limit ${list.wipLimit}` : 'Cards'}>
          {filtering ? `${cards.length}/${totalCount}` : totalCount}{list.wipLimit ? ` · WIP ${list.wipLimit}` : ''}
        </span>
      </header>
      <div className="flex min-h-[40px] flex-1 flex-col gap-2 overflow-y-auto px-2.5 pb-2">
        <SortableContext items={cards.map((c) => c._id)} strategy={verticalListSortingStrategy}>
          {cards.map((c) => <CardItem key={c._id} card={c} onOpen={onOpen} />)}
        </SortableContext>
        {filtering && cards.length === 0 && totalCount > 0 && <p className="py-4 text-center text-xs text-slate-500">No matching cards</p>}
      </div>
      <footer className="border-t border-line p-2">
        {adding ? (
          <form onSubmit={submit} className="flex flex-col gap-2">
            <textarea autoFocus rows={2} className="input resize-none" placeholder="Card title…" value={title} onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) submit(e); if (e.key === 'Escape') setAdding(false); }} />
            <div className="flex gap-2"><button className="btn-primary !py-1.5">Add card</button><button type="button" className="btn" onClick={() => setAdding(false)}>Cancel</button></div>
          </form>
        ) : (
          <button onClick={() => setAdding(true)} className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-slate-400 hover:bg-card hover:text-white"><Plus size={14} /> Add a card</button>
        )}
      </footer>
    </section>
  );
}
