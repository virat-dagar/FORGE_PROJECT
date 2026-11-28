const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema(
  {
    code: { type: String, required: true }, // "001", shown in the log and UI
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      required: true,
      index: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    authorName: { type: String, required: true }, // snapshot, so Atlas shows who wrote it
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    editedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Codes are unique within a project
commentSchema.index({ project: 1, code: 1 }, { unique: true });

module.exports = mongoose.model("Comment", commentSchema);
