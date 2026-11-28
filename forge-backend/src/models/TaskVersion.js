const mongoose = require("mongoose");

// Snapshot of a task description, saved each time it is overwritten.
const taskVersionSchema = new mongoose.Schema(
  {
    task: { type: mongoose.Schema.Types.ObjectId, ref: "Task", required: true, index: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    description: { type: String, default: "" },
    editor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    editorName: { type: String, default: "Unknown" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

taskVersionSchema.index({ task: 1, createdAt: -1 });

module.exports = mongoose.model("TaskVersion", taskVersionSchema);
