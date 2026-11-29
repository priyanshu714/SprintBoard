import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, closestCorners, useSensor, useSensors,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, horizontalListSortingStrategy, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { Activity, ArrowLeft, CalendarRange, Loader2, LogOut, Plus, UserPlus } from 'lucide-react';
import { useBoardStore, sortedLists } from '../store/boardStore';
import { useFilterStore } from '../store/filterStore';
import { useActivityStore } from '../store/activityStore';
import { useAuthStore } from '../store/authStore';
import { useBoardSocket } from '../hooks/useBoardSocket';
import { api } from '../api/client';
import { between, byPosition } from '../lib/position';
import { isFiltering, matchCard } from '../lib/filters';
import Column from '../components/Column';
import { CardView } from '../components/CardItem';
import CardModal from '../components/CardModal';
import ActivityDrawer from '../components/ActivityDrawer';
import ShareModal from '../components/ShareModal';
import FilterBar from '../components/FilterBar';
import PresenceStack from '../components/PresenceStack';
import Avatar from '../components/Avatar';

const fmt = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const collision = (args) =>
  args.active.data.current?.type === 'list'
    ? closestCenter({ ...args, droppableContainers: args.droppableContainers.filter((c) => c.data.current?.type === 'list') })
    : closestCorners(args);

export default function BoardView() {
  const { boardId } = useParams();
  const { board, lists, cards, status, error, load, reset } = useBoardStore();
  const f = useFilterStore();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const connected = useBoardSocket(boardId);

  const [openCard, setOpenCard] = useState(null);
  const [drawer, setDrawer] = useState(false);
  const [share, setShare] = useState(false);
  const [active, setActive] = useState(null); // { type, id }
  const [newList, setNewList] = useState(null); // null | string
  const origin = useRef(null);

  useEffect(() => {
    load(boardId);
    useFilterStore.getState().clear();
    useActivityStore.getState().reset();
    return () => reset();
  }, [boardId]); // eslint-disable-line

  // Server-side keyword search (Mongo text index), debounced; unioned with instant client matching.
  useEffect(() => {
    if (!f.q || f.q.length < 2) { useFilterStore.getState().setServerIds(null); return; }
    const t = setTimeout(() => {
      api.get(`/boards/${boardId}/cards`, { params: { q: f.q } })
        .then(({ data }) => useFilterStore.getState().setServerIds(new Set(data.cards.map((c) => c._id))))
        .catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [f.q, boardId]);

  const filtering = isFiltering(f);
  const ordered = useMemo(() => sortedLists(lists), [lists]);
  const { byList, totals, matchCount } = useMemo(() => {
    const byList = {}, totals = {};
    let matchCount = 0;
    for (const c of [...cards].sort(byPosition)) {
      totals[c.listId] = (totals[c.listId] || 0) + 1;
      if (matchCard(c, f)) { (byList[c.listId] ||= []).push(c); matchCount++; }
    }
    return { byList, totals, matchCount };
  }, [cards, f.q, f.assignees, f.labels, f.due, f.serverIds]); // eslint-disable-line

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // ----- drag & drop (reads fresh state from the stores to avoid stale closures) -----
  const visibleIn = (listId, { exclude, include } = {}) => {
    const flt = useFilterStore.getState();
    return useBoardStore.getState().cards
      .filter((c) => c.listId === listId && c._id !== exclude && (c._id === include || matchCard(c, flt)))
      .sort(byPosition);
  };
  const resolveOver = (over) => {
    if (!over) return {};
    if (over.data.current?.type === 'list') return { overListId: over.id, overCard: null };
    const overCard = useBoardStore.getState().cards.find((c) => c._id === over.id);
    return { overListId: overCard?.listId, overCard };
  };

  function onDragStart({ active: a }) {
    const type = a.data.current?.type;
    setActive({ type, id: a.id });
    if (type === 'card') {
      const c = useBoardStore.getState().cards.find((x) => x._id === a.id);
      origin.current = { listId: c.listId, position: c.position };
    }
  }

  function onDragOver({ active: a, over }) {
    if (!over || a.data.current?.type !== 'card') return;
    const st = useBoardStore.getState();
    const card = st.cards.find((c) => c._id === a.id);
    const { overListId, overCard } = resolveOver(over);
    if (!card || !overListId || card.listId === overListId) return;
    const target = visibleIn(overListId, { exclude: card._id });
    let idx = target.length;
    if (overCard) {
      const i = target.findIndex((c) => c._id === overCard._id);
      const t = a.rect.current.translated;
      idx = i + (t && t.top > over.rect.top + over.rect.height / 2 ? 1 : 0);
    }
    st.previewMove(card._id, overListId, between(target[idx - 1]?.position, target[idx]?.position));
  }

  function onDragCancel() {
    if (active?.type === 'card' && origin.current) useBoardStore.getState().restoreCard(active.id, origin.current);
    setActive(null);
  }

  function onDragEnd({ active: a, over }) {
    const st = useBoardStore.getState();
    setActive(null);
    if (a.data.current?.type === 'list') {
      if (!over) return;
      const { overListId } = resolveOver(over);
      const ls = sortedLists(st.lists);
      const oldI = ls.findIndex((l) => l._id === a.id), newI = ls.findIndex((l) => l._id === overListId);
      if (oldI < 0 || newI < 0 || oldI === newI) return;
      const arr = arrayMove(ls, oldI, newI);
      st.moveList(a.id, between(arr[newI - 1]?.position, arr[newI + 1]?.position), { position: ls[oldI].position });
      return;
    }
    const card = st.cards.find((c) => c._id === a.id);
    const o = origin.current;
    if (!card || !o) return;
    if (!over) return st.restoreCard(card._id, o);
    const { overListId = card.listId, overCard } = resolveOver(over);
    const items = visibleIn(overListId, { include: card._id });
    const oldI = items.findIndex((c) => c._id === card._id);
    const newI = overCard ? items.findIndex((c) => c._id === overCard._id) : oldI;
    if (overListId === o.listId && card.position === o.position && oldI === newI) return; // nothing changed
    const arr = oldI > -1 && newI > -1 && oldI !== newI ? arrayMove(items, oldI, newI) : items;
    const i = arr.findIndex((c) => c._id === card._id);
    st.moveCard(card._id, overListId, between(arr[i - 1]?.position, arr[i + 1]?.position), o);
  }

  if (status === 'loading' || status === 'idle') return <div className="flex h-full items-center justify-center text-slate-400"><Loader2 className="animate-spin" /></div>;
  if (status === 'error') return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-300">
      <p>{error}</p><Link to="/" className="btn"><ArrowLeft size={14} /> Back to boards</Link>
    </div>
  );

  const activeCard = active?.type === 'card' ? cards.find((c) => c._id === active.id) : null;
  const activeList = active?.type === 'list' ? lists.find((l) => l._id === active.id) : null;
  const daysLeft = board.sprintDates?.end ? Math.ceil((new Date(board.sprintDates.end) - Date.now()) / 864e5) : null;

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-4 border-b border-line bg-surface/80 px-5 py-3 backdrop-blur">
        <Link to="/" className="text-slate-400 hover:text-white"><ArrowLeft size={18} /></Link>
        <div>
          <h1 className="text-lg font-bold text-white">{board.title}</h1>
          {board.description && <p className="text-xs text-slate-500">{board.description}</p>}
        </div>
        {board.sprintName && (
          <span className="flex items-center gap-1.5 rounded-full bg-brand-gradient px-3 py-1 text-xs font-semibold text-white shadow-lg shadow-brand/25">
            <CalendarRange size={12} /> {board.sprintName}
            {board.sprintDates?.start && <> · {fmt(board.sprintDates.start)} – {fmt(board.sprintDates.end)}</>}
            {daysLeft != null && <span className="rounded-full bg-black/25 px-1.5">{daysLeft >= 0 ? `${daysLeft}d left` : 'ended'}</span>}
          </span>
        )}
        <div className="ml-auto flex items-center gap-4">
          <PresenceStack connected={connected} />
          <button className="btn" onClick={() => setShare(true)}><UserPlus size={14} /> Share</button>
          <button className="btn" onClick={() => setDrawer(true)}><Activity size={14} /> Activity</button>
          <div className="flex items-center gap-2"><Avatar user={user} size={28} /><button onClick={logout} title="Sign out" className="text-slate-500 hover:text-white"><LogOut size={16} /></button></div>
        </div>
      </header>

      <div className="border-b border-line px-5 py-2.5"><FilterBar totalMatches={matchCount} totalCards={cards.length} /></div>

      <DndContext sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={onDragCancel}>
        <div className="min-h-0 flex-1 overflow-x-auto p-4">
          <div className="flex h-full items-start gap-3">
            <SortableContext items={ordered.map((l) => l._id)} strategy={horizontalListSortingStrategy}>
              {ordered.map((l) => (
                <Column key={l._id} list={l} cards={byList[l._id] || []} totalCount={totals[l._id] || 0} filtering={filtering} onOpen={setOpenCard} />
              ))}
            </SortableContext>
            <div className="w-72 shrink-0">
              {newList === null ? (
                <button onClick={() => setNewList('')} className="flex w-full items-center gap-2 rounded-xl border border-dashed border-line px-3 py-3 text-sm text-slate-400 hover:border-brand/60 hover:text-white"><Plus size={14} /> Add list</button>
              ) : (
                <form className="space-y-2 rounded-xl border border-line bg-surface p-2.5"
                  onSubmit={(e) => { e.preventDefault(); if (newList.trim()) useBoardStore.getState().createList(newList.trim()); setNewList(null); }}>
                  <input autoFocus className="input" placeholder="List title…" value={newList} onChange={(e) => setNewList(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setNewList(null)} />
                  <div className="flex gap-2"><button className="btn-primary !py-1.5">Add list</button><button type="button" className="btn" onClick={() => setNewList(null)}>Cancel</button></div>
                </form>
              )}
            </div>
          </div>
        </div>
        <DragOverlay>
          {activeCard ? <CardView card={activeCard} overlay /> : activeList ? (
            <div className="w-72 rounded-xl border border-brand bg-surface px-4 py-3 text-sm font-semibold text-white shadow-2xl shadow-brand/30">{activeList.title}</div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {openCard && <CardModal cardId={openCard} onClose={() => setOpenCard(null)} />}
      {share && <ShareModal onClose={() => setShare(false)} />}
      {drawer && <ActivityDrawer boardId={boardId} onClose={() => setDrawer(false)} />}
    </div>
  );
}
