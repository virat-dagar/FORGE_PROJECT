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
    // PENDING = invited, waiting for the user to accept. Only ACCEPTED grants access.
    status: {
      type: String,
      enum: ["PENDING", "ACCEPTED"],
      default: "ACCEPTED",
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);

// One membership per user per project
membershipSchema.index({ project: 1, user: 1 }, { unique: true });

module.exports = mongoose.model("Membership", membershipSchema);
