const mongoose = require("mongoose");
const Project = require("../models/Project");
const Membership = require("../models/Membership");
const User = require("../models/User");
const { recordActivity } = require("./activity");

const RANK = { VIEWER: 1, MEMBER: 2, ADMIN: 3, OWNER: 4 };

// Returns { project, membership } when allowed, or { status } when denied
async function assertProjectAccess(projectId, userId, minRole = "VIEWER") {
  if (!mongoose.isValidObjectId(projectId)) return { status: 404 };

  const project = await Project.findById(projectId);
  if (!project) return { status: 404 };

  const membership = await Membership.findOne({
    project: projectId,
    user: userId,
    status: "ACCEPTED",
  });

  const denied = !membership || RANK[membership.role] < RANK[minRole];
  if (denied) {
    const user = await User.findById(userId).select("name");
    await recordActivity({
      projectId,
      actor: userId,
      actorName: user?.name,
      action: "ACCESS_DENIED",
      entityType: "ACCESS",
      entityId: projectId,
      summary: `${user?.name || "Unknown user"} was denied access (needs ${minRole})`,
    });
    return { status: 403 };
  }

  return { project, membership };
}

function sendAccessError(res, check) {
  const message =
    check.status === 404
      ? "Project not found"
      : "You do not have access to this project";
  return res.status(check.status).json({ message });
}

module.exports = { assertProjectAccess, sendAccessError, RANK };
