const mongoose = require("mongoose");

const membershipSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    role: {
      type: String,
      enum: ["OWNER", "ADMIN", "MEMBER", "VIEWER"],
      default: "MEMBER",
    },
  },
  { timestamps: true },
);

// One membership per user per project
membershipSchema.index({ project: 1, user: 1 }, { unique: true });

module.exports = mongoose.model("Membership", membershipSchema);
