import { Router } from 'express';
import Board from '../models/Board.js';
import List from '../models/List.js';
import Card from '../models/Card.js';
import { requireAuth, requireBoardMember } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { wrap } from '../middleware/errorHandler.js';
import User from '../models/User.js';
import { boardCreateSchema, memberAddSchema } from '../validators/schemas.js';
import { emitBoard, room } from '../services/realtime.js';

const r = Router();
r.use(requireAuth);

r.get('/', wrap(async (req, res) => {
  const boards = await Board.find({ $or: [{ owner: req.user._id }, { members: req.user._id }] }).sort({ updatedAt: -1 });
  res.json({ boards });
}));

r.post('/', validate(boardCreateSchema), wrap(async (req, res) => {
  const board = await Board.create({ ...req.body, owner: req.user._id, members: [req.user._id],
    labels: [{ id: 'bug', name: 'Bug', color: '#EF4444' }, { id: 'feature', name: 'Feature', color: '#8B5CF6' }] });
  await List.insertMany(['To Do', 'In Progress', 'Done'].map((title, i) => ({ boardId: board._id, title, position: (i + 1) * 1000 })));
  res.status(201).json({ board });
}));

// Full board payload: board + members + lists + cards (initial load / resync after rollback)
r.get('/:boardId', requireBoardMember, wrap(async (req, res) => {
  const [board, lists, cards] = await Promise.all([
    Board.findById(req.board._id).populate('members', 'name email avatarUrl'),
    List.find({ boardId: req.board._id }).sort({ position: 1 }),
    Card.find({ boardId: req.board._id }).sort({ position: 1 }),
  ]);
  res.json({ board, lists, cards });
}));
const ownerOnly = (req, res, next) =>
  String(req.board.owner) === String(req.user._id) ? next() : res.status(403).json({ message: 'Only the board owner can manage members' });

// Invite an existing user by email
r.post('/:boardId/members', requireBoardMember, ownerOnly, validate(memberAddSchema), wrap(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user) return res.status(404).json({ message: 'No registered user with that email — ask them to sign up first' });
  if (req.board.members.some((m) => String(m) === String(user._id))) return res.status(409).json({ message: 'Already a member' });
  await Board.updateOne({ _id: req.board._id }, { $addToSet: { members: user._id } });
  const pub = { _id: user._id, name: user.name, email: user.email, avatarUrl: user.avatarUrl };
  emitBoard(req, 'member:added', { user: pub });
  res.status(201).json({ user: pub });
}));

r.delete('/:boardId/members/:userId', requireBoardMember, ownerOnly, wrap(async (req, res) => {
  const { userId } = req.params;
  if (String(req.board.owner) === userId) return res.status(400).json({ message: 'The owner cannot be removed' });
  await Board.updateOne({ _id: req.board._id }, { $pull: { members: userId } });
  emitBoard(req, 'member:removed', { userId });
  // Kick the removed user's live connections so they stop receiving board events.
  const sockets = await req.app.get('io').in(room(req.board._id)).fetchSockets();
  sockets.filter((s) => String(s.data.user._id) === userId).forEach((s) => s.disconnect(true));
  res.json({ ok: true });
}));

export default r;
