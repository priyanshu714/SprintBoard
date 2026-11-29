import ActivityLog from '../models/ActivityLog.js';
import { emitBoard } from './realtime.js';

// Append-only write + live broadcast.
export async function logActivity(req, { actionType, entityType, entityId, summary, metadata = {} }, clientMutationId) {
  const entry = await ActivityLog.create({
    boardId: req.board._id,
    actor: { id: req.user._id, name: req.user.name, avatarUrl: req.user.avatarUrl },
    actionType, entityType, entityId, summary, metadata,
  });
  emitBoard(req, 'activity:new', { entry: entry.toObject() }, clientMutationId);
  return entry;
}
