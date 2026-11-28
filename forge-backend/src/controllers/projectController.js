const Project = require("../models/Project");
const Membership = require("../models/Membership");
const Task = require("../models/Task");
const { assertProjectAccess, sendAccessError } = require("../utils/access");
const { recordActivity } = require("../utils/activity");

exports.createProject = async (req, res) => {
  const { name, description } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ message: "name is required" });
  }

  const project = await Project.create({
    name,
    description,
    owner: req.user._id,
  });
  await Membership.create({
    project: project._id,
    user: req.user._id,
    role: "OWNER",
  });
  await recordActivity({
    projectId: project._id,
    actor: req.user._id,
    actorName: req.user.name,
    action: "PROJECT_CREATED",
    entityType: "PROJECT",
    entityId: project._id,
    summary: `${req.user.name} created the project`,
  });

  res.status(201).json({ project });
};

exports.listProjects = async (req, res) => {
  const memberships = await Membership.find({ user: req.user._id });
  const ids = memberships.map((m) => m.project);
  const projects = await Project.find({ _id: { $in: ids } }).sort({
    createdAt: -1,
  });

  // Include the caller's role so the UI can show it
  const roleByProject = Object.fromEntries(
    memberships.map((m) => [m.project.toString(), m.role]),
  );
  const result = projects.map((p) => ({
    ...p.toObject(),
    myRole: roleByProject[p._id.toString()],
  }));

  res.json({ projects: result });
};

exports.getProject = async (req, res) => {
  const check = await assertProjectAccess(
    req.params.id,
    req.user._id,
    "VIEWER",
  );
  if (check.status) return sendAccessError(res, check);

  res.json({ project: check.project, myRole: check.membership.role });
};

exports.deleteProject = async (req, res) => {
  const check = await assertProjectAccess(req.params.id, req.user._id, "OWNER");
  if (check.status) return sendAccessError(res, check);

  await Task.deleteMany({ project: check.project._id });
  await Membership.deleteMany({ project: check.project._id });
  await check.project.deleteOne();

  res.json({ message: "Project deleted" });
};
