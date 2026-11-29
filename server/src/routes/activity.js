import { Router } from 'express';
import ActivityLog from '../models/ActivityLog.js';
import { requireAuth, requireBoardMember } from '../middleware/auth.js';
import { wrap } from '../middleware/errorHandler.js';

const r = Router({ mergeParams: true });
r.use(requireAuth, requireBoardMember);

// GET ?actionType=&actor=&entityId=&limit=30&cursor=<ISO createdAt of last item>
// Cursor pagination on { boardId, createdAt:-1 } — stable, no skip().
r.get('/', wrap(async (req, res) => {
  const { actionType, actor, entityId, cursor } = req.query;
  const limit = Math.min(Number(req.query.limit) || 30, 100);
  const f = { boardId: req.board._id };
  if (actionType) f.actionType = { $in: String(actionType).split(',') };
  if (actor) f['actor.id'] = actor;
  if (entityId) f.entityId = entityId;
  if (cursor) f.createdAt = { $lt: new Date(String(cursor)) };
  const items = await ActivityLog.find(f).sort({ createdAt: -1 }).limit(limit + 1).lean();
  const hasMore = items.length > limit;
  if (hasMore) items.pop();
  res.json({ items, nextCursor: hasMore ? items[items.length - 1].createdAt : null });
}));
export default r;
