import { Router } from 'express';
import Card from '../models/Card.js';
import List from '../models/List.js';
import { requireAuth, requireBoardMember } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { wrap } from '../middleware/errorHandler.js';
import { cardCreateSchema, cardUpdateSchema, cardMoveSchema, commentSchema } from '../validators/schemas.js';
import { logActivity } from '../services/activity.service.js';
import { emitBoard } from '../services/realtime.js';
import { rebalanceCards } from '../services/position.service.js';

const r = Router({ mergeParams: true });
r.use(requireAuth, requireBoardMember);

const findCard = (req) => Card.findOne({ _id: req.params.cardId, boardId: req.board._id });

// Search + facets: ?q=&assignee=id,id&label=a,b&due=overdue|today|next7|none
r.get('/', wrap(async (req, res) => {
  const { q, assignee, label, due } = req.query;
  const f = { boardId: req.board._id };
  if (q) f.$text = { $search: String(q) };
  if (assignee) f.assignees = { $in: String(assignee).split(',') };
  if (label) f.labels = { $in: String(label).split(',') };
  const sod = new Date(); sod.setHours(0, 0, 0, 0);
  const eod = new Date(sod.getTime() + 864e5);
  if (due === 'overdue') f.dueDate = { $lt: sod };
  else if (due === 'today') f.dueDate = { $gte: sod, $lt: eod };
  else if (due === 'next7') f.dueDate = { $gte: sod, $lt: new Date(sod.getTime() + 7 * 864e5) };
  else if (due === 'none') f.dueDate = null;
  res.json({ cards: await Card.find(f).sort({ listId: 1, position: 1 }) });
}));

r.post('/', validate(cardCreateSchema), wrap(async (req, res) => {
  const { clientMutationId, ...data } = req.body;
  const list = await List.findOne({ _id: data.listId, boardId: req.board._id });
  if (!list) return res.status(400).json({ message: 'List does not belong to this board' });
  if (list.wipLimit && (await Card.countDocuments({ listId: list._id })) >= list.wipLimit)
    return res.status(409).json({ message: `WIP limit (${list.wipLimit}) reached for '${list.title}'` });
  const card = await Card.create({ ...data, boardId: req.board._id, createdBy: req.user._id });
  emitBoard(req, 'card:created', { card }, clientMutationId);
  await logActivity(req, { actionType: 'CARD_CREATED', entityType: 'CARD', entityId: card._id, summary: `Created '${card.title}' in ${list.title}`, metadata: { toListId: list._id, toPosition: card.position } }, clientMutationId);
  res.status(201).json({ card });
}));

r.patch('/:cardId', validate(cardUpdateSchema), wrap(async (req, res) => {
  const { clientMutationId, ...changes } = req.body;
  const card = await findCard(req);
  if (!card) return res.status(404).json({ message: 'Card not found' });
  const diff = {};
  for (const [k, v] of Object.entries(changes)) { diff[k] = { from: card[k], to: v }; card[k] = v; }
  await card.save();
  emitBoard(req, 'card:updated', { card }, clientMutationId);
  await logActivity(req, { actionType: 'CARD_UPDATED', entityType: 'CARD', entityId: card._id,
    summary: `Updated ${Object.keys(diff).join(', ')} on '${card.title}'`, metadata: { diff } }, clientMutationId);
  res.json({ card });
}));

r.patch('/:cardId/move', validate(cardMoveSchema), wrap(async (req, res) => {
  const { listId, position, clientMutationId } = req.body;
  const card = await findCard(req);
  if (!card) return res.status(404).json({ message: 'Card not found' });
  const [from, to] = await Promise.all([List.findById(card.listId), List.findOne({ _id: listId, boardId: req.board._id })]);
  if (!to) return res.status(400).json({ message: 'Target list not on this board' });
  const crossList = String(card.listId) !== String(to._id);
  if (crossList && to.wipLimit && (await Card.countDocuments({ listId: to._id })) >= to.wipLimit)
    return res.status(409).json({ message: `WIP limit (${to.wipLimit}) reached for '${to.title}'` });
  const meta = { fromListId: card.listId, toListId: to._id, fromPosition: card.position, toPosition: position };
  card.listId = to._id; card.position = position;
  await card.save();
  const rebalanced = await rebalanceCards(to._id);
  emitBoard(req, 'card:moved', { card, rebalanced: rebalanced?.map((c) => ({ _id: c._id, position: c.position })) }, clientMutationId);
  await logActivity(req, { actionType: 'CARD_MOVED', entityType: 'CARD', entityId: card._id,
    summary: crossList ? `Moved '${card.title}' from ${from?.title} to ${to.title}` : `Reordered '${card.title}' in ${to.title}`, metadata: meta }, clientMutationId);
  res.json({ card, rebalanced: rebalanced?.map((c) => ({ _id: c._id, position: c.position })) });
}));

r.delete('/:cardId', wrap(async (req, res) => {
  const card = await findCard(req);
  if (!card) return res.status(404).json({ message: 'Card not found' });
  await card.deleteOne();
  const cmid = req.query.clientMutationId;
  emitBoard(req, 'card:deleted', { cardId: card._id, listId: card.listId }, cmid);
  await logActivity(req, { actionType: 'CARD_DELETED', entityType: 'CARD', entityId: card._id, summary: `Deleted '${card.title}'` }, cmid);
  res.json({ ok: true });
}));

r.post('/:cardId/comments', validate(commentSchema), wrap(async (req, res) => {
  const card = await findCard(req);
  if (!card) return res.status(404).json({ message: 'Card not found' });
  const comment = { id: req.body.id, author: req.user._id, text: req.body.text, createdAt: new Date() };
  card.comments.push(comment);
  await card.save();
  emitBoard(req, 'comment:added', { cardId: card._id, comment }, req.body.clientMutationId);
  await logActivity(req, { actionType: 'COMMENT_ADDED', entityType: 'CARD', entityId: card._id, summary: `Commented on '${card.title}'` }, req.body.clientMutationId);
  res.status(201).json({ comment });
}));
export default r;
