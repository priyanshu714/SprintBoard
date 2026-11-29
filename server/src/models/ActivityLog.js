import mongoose from 'mongoose';

const ACTIONS = ['CARD_CREATED', 'CARD_MOVED', 'CARD_UPDATED', 'CARD_DELETED', 'COMMENT_ADDED', 'LIST_CREATED', 'LIST_REORDERED'];

const activitySchema = new mongoose.Schema(
  {
    boardId: { type: mongoose.Schema.Types.ObjectId, ref: 'Board', required: true, index: true },
    actor: {
      id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      name: { type: String, required: true },
      avatarUrl: String,
    },
    actionType: { type: String, enum: ACTIONS, required: true },
    entityType: { type: String, enum: ['BOARD', 'LIST', 'CARD'], required: true },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
    summary: { type: String, required: true },
    metadata: {
      fromListId: mongoose.Schema.Types.ObjectId,
      toListId: mongoose.Schema.Types.ObjectId,
      fromPosition: Number,
      toPosition: Number,
      diff: mongoose.Schema.Types.Mixed,
    },
    createdAt: { type: Date, default: Date.now, immutable: true },
  },
  { versionKey: false }
);

activitySchema.index({ boardId: 1, createdAt: -1 });
activitySchema.index({ boardId: 1, actionType: 1, createdAt: -1 });
activitySchema.index({ boardId: 1, 'actor.id': 1, createdAt: -1 });
activitySchema.index({ boardId: 1, entityId: 1, createdAt: -1 }); // card history

// Append-only: block every mutating path.
const block = function () {
  throw new Error('ActivityLog is immutable: updates and deletes are not allowed');
};
['updateOne', 'updateMany', 'findOneAndUpdate', 'findOneAndReplace', 'replaceOne',
 'deleteOne', 'deleteMany', 'findOneAndDelete'].forEach((op) => activitySchema.pre(op, block));
activitySchema.pre('save', function (next) {
  if (!this.isNew) return next(new Error('ActivityLog is immutable'));
  next();
});
activitySchema.pre('deleteOne', { document: true, query: false }, block);

export default mongoose.model('ActivityLog', activitySchema);
