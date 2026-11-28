const mongoose = require("mongoose");

// Append-only. There is no update or delete path in the API.
const activitySchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    actorName: { type: String, default: "Unknown" }, // snapshot, so the record never changes meaning
    action: {
      type: String,
      required: true,
      enum: [
        "PROJECT_CREATED",
        "PROJECT_DELETED",
        "TASK_CREATED",
        "TASK_UPDATED",
        "MEMBER_INVITED",
        "MEMBER_REMOVED",
        "ACCESS_DENIED",
        "COMMENT_ADDED",
        "COMMENT_EDITED",
        "TASK_DELETED",
        "INVITE_ACCEPTED",
        "INVITE_DECLINED"
      ],
    },
    entityType: {
      type: String,
      enum: ["PROJECT", "TASK", "MEMBERSHIP", "ACCESS", "COMMENT"],
      required: true,
    },
    entityId: { type: String, default: null },
    summary: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

activitySchema.index({ project: 1, createdAt: -1 });

module.exports = mongoose.model("Activity", activitySchema);
