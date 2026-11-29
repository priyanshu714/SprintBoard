import mongoose from "mongoose";

const labelSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    color: { type: String, required: true },
  },
  { _id: false },
);

const boardSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    sprintName: { type: String, default: "" },
    sprintDates: { start: Date, end: Date },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    labels: [labelSchema],
  },
  { timestamps: true },
);

boardSchema.index({ owner: 1, updatedAt: -1 });
boardSchema.index({ members: 1 });

export default mongoose.model("Board", boardSchema);
