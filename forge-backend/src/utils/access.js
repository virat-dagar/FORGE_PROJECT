const mongoose = require("mongoose");
const Project = require("../models/Project");
const Membership = require("../models/Membership");

const RANK = { VIEWER: 1, MEMBER: 2, ADMIN: 3, OWNER: 4 };

// Returns { project, membership } when allowed, or { status } when denied
async function assertProjectAccess(projectId, userId, minRole = "VIEWER") {
  if (!mongoose.isValidObjectId(projectId)) return { status: 404 };

  const project = await Project.findById(projectId);
  if (!project) return { status: 404 };

  const membership = await Membership.findOne({
    project: projectId,
    user: userId,
  });
  if (!membership) return { status: 403 };

  if (RANK[membership.role] < RANK[minRole]) return { status: 403 };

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
