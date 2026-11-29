import { Router } from 'express';
import List from '../models/List.js';
import { requireAuth, requireBoardMember } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { wrap } from '../middleware/errorHandler.js';
import { listCreateSchema, listMoveSchema } from '../validators/schemas.js';
import { logActivity } from '../services/activity.service.js';
import { emitBoard } from '../services/realtime.js';
import { rebalanceLists } from '../services/position.service.js';

const r = Router({ mergeParams: true });
r.use(requireAuth, requireBoardMember);

r.post('/', validate(listCreateSchema), wrap(async (req, res) => {
  const { clientMutationId, ...data } = req.body;
  const list = await List.create({ ...data, boardId: req.board._id });
  emitBoard(req, 'list:created', { list }, clientMutationId);
  await logActivity(req, { actionType: 'LIST_CREATED', entityType: 'LIST', entityId: list._id, summary: `Created list '${list.title}'` }, clientMutationId);
  res.status(201).json({ list });
}));

r.patch('/:listId/move', validate(listMoveSchema), wrap(async (req, res) => {
  const list = await List.findOne({ _id: req.params.listId, boardId: req.board._id });
  if (!list) return res.status(404).json({ message: 'List not found' });
  const from = list.position;
  list.position = req.body.position;
  await list.save();
  const rebalanced = await rebalanceLists(req.board._id);
  emitBoard(req, 'list:reordered', { list, rebalanced }, req.body.clientMutationId);
  await logActivity(req, { actionType: 'LIST_REORDERED', entityType: 'LIST', entityId: list._id,
    summary: `Reordered list '${list.title}'`, metadata: { fromPosition: from, toPosition: list.position } }, req.body.clientMutationId);
  res.json({ list, rebalanced });
}));
export default r;
