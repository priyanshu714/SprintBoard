export const DUE_PRESETS = [
  { id: 'overdue', label: 'Overdue' }, { id: 'today', label: 'Due Today' },
  { id: 'next7', label: 'Next 7 Days' }, { id: 'none', label: 'No Due Date' },
];
export const isFiltering = (f) => !!(f.q || f.assignees.length || f.labels.length || f.due);

const sod = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
export function dueState(dueDate) {
  if (!dueDate) return null;
  const t = new Date(dueDate).getTime(), s = sod();
  if (t < s) return 'overdue';
  if (t < s + 864e5) return 'today';
  if (t < s + 7 * 864e5) return 'soon';
  return 'later';
}
export function matchCard(c, f) {
  if (f.q) {
    const q = f.q.toLowerCase();
    const hit = c.title.toLowerCase().includes(q) || (c.description || '').toLowerCase().includes(q) || f.serverIds?.has(c._id);
    if (!hit) return false;
  }
  if (f.assignees.length && !c.assignees.some((a) => f.assignees.includes(a))) return false;
  if (f.labels.length && !c.labels.some((l) => f.labels.includes(l))) return false;
  if (f.due) {
    const st = dueState(c.dueDate);
    if (f.due === 'none') return !c.dueDate;
    if (f.due === 'overdue') return st === 'overdue';
    if (f.due === 'today') return st === 'today';
    if (f.due === 'next7') return st === 'today' || st === 'soon';
  }
  return true;
}
