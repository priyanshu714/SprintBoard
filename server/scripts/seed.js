import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import '../src/config/env.js';
import { connectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import Board from '../src/models/Board.js';
import List from '../src/models/List.js';
import Card from '../src/models/Card.js';
import ActivityLog from '../src/models/ActivityLog.js';

await connectDB();
// ActivityLog model blocks deletes by design, so reset via the raw collection (dev only).
await Promise.all([User, Board, List, Card].map((M) => M.deleteMany({})));
await mongoose.connection.collection('activitylogs').deleteMany({});

const passwordHash = await bcrypt.hash('password123', 10);
const av = (n) => `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(n)}`;
const [asha, rohan, meera] = await User.insertMany(
  [['Asha Nair', 'asha@demo.dev', 'admin'], ['Rohan Gupta', 'rohan@demo.dev', 'member'], ['Meera Iyer', 'meera@demo.dev', 'member']]
    .map(([name, email, role]) => ({ name, email, role, passwordHash, avatarUrl: av(name) }))
);

const day = 864e5, now = Date.now();
const board = await Board.create({
  title: 'Platform Team', description: 'Sprint planning board', sprintName: 'Sprint 24',
  sprintDates: { start: new Date(now - 4 * day), end: new Date(now + 10 * day) },
  owner: asha._id, members: [asha._id, rohan._id, meera._id],
  labels: [{ id: 'bug', name: 'Bug', color: '#EF4444' }, { id: 'feature', name: 'Feature', color: '#8B5CF6' },
           { id: 'infra', name: 'Infra', color: '#06B6D4' }, { id: 'design', name: 'Design', color: '#EC4899' }],
});

const titles = ['Backlog', 'To Do', 'In Progress', 'In Review', 'Done'];
const lists = await List.insertMany(titles.map((title, i) => ({ boardId: board._id, title, position: (i + 1) * 1000, ...(title === 'In Progress' ? { wipLimit: 4 } : {}) })));
const L = Object.fromEntries(lists.map((l) => [l.title, l]));

const spec = [
  ['Backlog', 'Dark-mode audit for settings pages', ['design'], [meera], 'low', null],
  ['Backlog', 'Rate-limit public API', ['infra', 'feature'], [], 'medium', 12],
  ['To Do', 'Auth middleware', ['feature'], [rohan], 'high', 2],
  ['To Do', 'Fix duplicate toast on login', ['bug'], [meera], 'medium', -1],
  ['To Do', 'Write ADR for event bus', ['infra'], [asha], 'low', 5],
  ['In Progress', 'Drag-and-drop columns', ['feature'], [asha, rohan], 'urgent', 0],
  ['In Progress', 'Mongo compound index review', ['infra'], [rohan], 'high', 1],
  ['In Review', 'Card detail modal', ['feature', 'design'], [meera], 'medium', 3],
  ['Done', 'Project scaffold + CI', ['infra'], [asha], 'low', -6],
  ['Done', 'JWT login flow', ['feature'], [rohan], 'high', -3],
];
const perList = {};
const cards = await Card.insertMany(spec.map(([l, title, labels, who, priority, due]) => {
  perList[l] = (perList[l] || 0) + 1;
  return { boardId: board._id, listId: L[l]._id, title, description: `Details for: ${title}`, position: perList[l] * 1000,
    labels, assignees: who.map((u) => u._id), priority, dueDate: due == null ? null : new Date(now + due * day), createdBy: asha._id,
    comments: title === 'Auth middleware' ? [{ id: 'c1', author: asha._id, text: 'Use httpOnly cookies + Bearer fallback.', createdAt: new Date() }] : [] };
}));

const actor = (u) => ({ id: u._id, name: u.name, avatarUrl: u.avatarUrl });
const logs = cards.map((c, i) => ({
  boardId: board._id, actor: actor([asha, rohan, meera][i % 3]), actionType: 'CARD_CREATED', entityType: 'CARD', entityId: c._id,
  summary: `Created '${c.title}'`, createdAt: new Date(now - (cards.length - i) * 36e5),
}));
logs.push({ boardId: board._id, actor: actor(rohan), actionType: 'CARD_MOVED', entityType: 'CARD', entityId: cards[6]._id,
  summary: "Moved 'Mongo compound index review' from To Do to In Progress",
  metadata: { fromListId: L['To Do']._id, toListId: L['In Progress']._id }, createdAt: new Date(now - 18e5) });
await ActivityLog.insertMany(logs);

console.log('Seeded. Login with asha@demo.dev / password123 (also rohan@, meera@)');
await mongoose.disconnect();
