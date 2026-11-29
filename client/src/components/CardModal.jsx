import { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Trash2, X } from 'lucide-react';
import { useBoardStore } from '../store/boardStore';
import { useActivityStore } from '../store/activityStore';
import { api, errMsg } from '../api/client';
import { toast } from '../store/toastStore';
import { exactTime, relTime, useNow } from '../lib/time';
import { PRIORITY } from './CardItem';
import { ActivityItem } from './ActivityDrawer';
import Avatar from './Avatar';

// Draft state that follows remote changes until the user starts typing.
function useDraft(value) {
  const [draft, setDraft] = useState(value);
  const dirty = useRef(false);
  useEffect(() => { if (!dirty.current) setDraft(value); }, [value]);
  return [draft, (v) => { dirty.current = true; setDraft(v); }, () => { dirty.current = false; }];
}
const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export default function CardModal({ cardId, onClose }) {
  const card = useBoardStore((s) => s.cards.find((c) => c._id === cardId));
  const board = useBoardStore((s) => s.board);
  const lists = useBoardStore((s) => s.lists);
  const { updateCard, deleteCard, addComment } = useBoardStore();
  const latest = useActivityStore((s) => s.latest);
  const now = useNow();

  const [title, setTitle, cleanTitle] = useDraft(card?.title || '');
  const [desc, setDesc, cleanDesc] = useDraft(card?.description || '');
  const [comment, setComment] = useState('');
  const [history, setHistory] = useState(null);

  useEffect(() => { if (!card) onClose(); }, [card]); // eslint-disable-line
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  useEffect(() => {
    let alive = true;
    api.get(`/boards/${board._id}/activity`, { params: { entityId: cardId, limit: 30 } })
      .then(({ data }) => alive && setHistory(data.items))
      .catch((e) => toast.error(`Could not load card history: ${errMsg(e)}`));
    return () => { alive = false; };
  }, [cardId, board._id]);
  // live card history
  useEffect(() => {
    if (latest && latest.entityId === cardId) setHistory((h) => (h && !h.some((x) => x._id === latest._id) ? [latest, ...h] : h));
  }, [latest, cardId]);

  if (!card) return null;
  const list = lists.find((l) => l._id === card.listId);
  const member = (id) => board.members.find((m) => m._id === id);
  const toggle = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const saveTitle = () => { const t = title.trim(); cleanTitle(); if (!t) return setTitle(card.title); if (t !== card.title) updateCard(cardId, { title: t }); };
  const saveDesc = () => { cleanDesc(); if (desc !== card.description) updateCard(cardId, { description: desc }); };
  const postComment = (e) => { e.preventDefault(); const t = comment.trim(); if (!t) return; addComment(cardId, t); setComment(''); };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="my-8 w-full max-w-4xl rounded-2xl border border-line bg-surface shadow-2xl">
        <header className="flex items-start gap-3 border-b border-line p-5">
          <div className="flex-1">
            <p className="mb-1 text-xs text-slate-500">in list <span className="font-semibold text-slate-300">{list?.title}</span></p>
            <input className="w-full bg-transparent text-xl font-semibold text-white outline-none focus:ring-1 focus:ring-brand rounded px-1 -mx-1"
              value={title} onChange={(e) => setTitle(e.target.value)} onBlur={saveTitle} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          </div>
          <button onClick={() => { deleteCard(cardId); onClose(); }} className="btn !text-red-300 hover:!border-red-500/60"><Trash2 size={14} /> Delete</button>
          <button onClick={onClose} className="rounded p-1.5 text-slate-400 hover:bg-card hover:text-white"><X size={18} /></button>
        </header>

        <div className="grid gap-6 p-5 md:grid-cols-[1fr_260px]">
          <div className="space-y-6">
            <section>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Description</h4>
              <textarea rows={5} className="input resize-y" placeholder="Add a more detailed description…" value={desc} onChange={(e) => setDesc(e.target.value)} onBlur={saveDesc} />
            </section>

            <section>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Comments ({card.comments.length})</h4>
              <form onSubmit={postComment} className="mb-3 flex gap-2">
                <input className="input" placeholder="Write a comment…" value={comment} onChange={(e) => setComment(e.target.value)} />
                <button className="btn-primary" aria-label="Send"><Send size={14} /></button>
              </form>
              <ul className="space-y-2.5">
                {[...card.comments].reverse().map((m) => {
                  const a = member(m.author);
                  return (
                    <li key={m.id} className={`flex gap-2.5 ${m.pending ? 'opacity-60' : ''}`}>
                      <Avatar user={a} size={26} />
                      <div className="flex-1 rounded-lg border border-line bg-card p-2.5">
                        <div className="mb-0.5 flex items-center gap-2 text-xs"><span className="font-semibold text-white">{a?.name || 'Unknown'}</span><time className="text-slate-500" title={exactTime(m.createdAt)}>{relTime(m.createdAt, now)}</time></div>
                        <p className="whitespace-pre-wrap text-sm text-slate-300">{m.text}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Card activity</h4>
              {history === null ? <Loader2 className="animate-spin text-slate-500" size={16} /> : (
                <ul className="space-y-2">
                  {history.map((e) => <ActivityItem key={e._id} entry={e} now={now} />)}
                  {history.length === 0 && <li className="text-sm text-slate-500">No history yet.</li>}
                </ul>
              )}
            </section>
          </div>

          <aside className="space-y-5">
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Priority</h4>
              <div className="grid grid-cols-2 gap-1.5">
                {['low', 'medium', 'high', 'urgent'].map((p) => (
                  <button key={p} onClick={() => updateCard(cardId, { priority: p })}
                    className={`rounded-md border px-2 py-1.5 text-xs font-semibold uppercase ${card.priority === p ? PRIORITY[p] : 'border-line text-slate-500 hover:text-slate-300'}`}>{p}</button>
                ))}
              </div>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Due date</h4>
              <div className="flex gap-1.5">
                <input type="date" className="input" value={toInputDate(card.dueDate)} onChange={(e) => updateCard(cardId, { dueDate: e.target.value ? new Date(e.target.value).toISOString() : null })} />
                {card.dueDate && <button className="btn" onClick={() => updateCard(cardId, { dueDate: null })} aria-label="Clear due date"><X size={14} /></button>}
              </div>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Labels</h4>
              <div className="flex flex-wrap gap-1.5">
                {board.labels.map((l) => {
                  const on = card.labels.includes(l.id);
                  return <button key={l.id} onClick={() => updateCard(cardId, { labels: toggle(card.labels, l.id) })}
                    className="rounded px-2 py-1 text-xs font-semibold transition" style={on ? { background: l.color, color: '#fff' } : { background: `${l.color}22`, color: l.color }}>{l.name}</button>;
                })}
              </div>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Assignees</h4>
              <div className="space-y-1">
                {board.members.map((m) => {
                  const on = card.assignees.includes(m._id);
                  return (
                    <button key={m._id} onClick={() => updateCard(cardId, { assignees: toggle(card.assignees, m._id) })}
                      className={`flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-sm ${on ? 'border-brand/60 bg-brand/10 text-white' : 'border-line text-slate-400 hover:text-slate-200'}`}>
                      <Avatar user={m} size={20} /> {m.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
