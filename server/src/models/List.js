import mongoose from 'mongoose';


const listSchema = new mongoose.Schema(
  {
    boardId: { type: mongoose.Schema.Types.ObjectId, ref: 'Board', required: true },
    title: { type: String, required: true, trim: true },
    position: { type: Number, required: true },
    wipLimit: { type: Number, min: 1 },
  },
  { timestamps: true }
);

listSchema.index({ boardId: 1, position: 1 });

export default mongoose.model('List', listSchema);
