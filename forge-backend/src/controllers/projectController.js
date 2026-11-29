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
  const memberships = await Membership.find({
    user: req.user._id,
    status: "ACCEPTED",
  });
  const ids = memberships.map((m) => m.project);
  const roleByProject = new Map(memberships.map((m) => [String(m.project), m.role]));
  const projects = await Project.find({ _id: { $in: ids } }).sort({ createdAt: -1 }).lean();
  const counts = await Task.aggregate([
    { $match: { project: { $in: ids } } },
    { $group: { _id: "$project", totalCount: { $sum: 1 }, doneCount: { $sum: { $cond: [{ $eq: ["$status", "DONE"] }, 1, 0] } } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c]));
  const result = projects.map((p) => {
    const c = countMap.get(String(p._id)) || { totalCount: 0, doneCount: 0 };
    return { ...p, myRole: roleByProject.get(String(p._id)), totalCount: c.totalCount, doneCount: c.doneCount };
  });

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


exports.updateProject = async (req, res) => {
  const check = await assertProjectAccess(req.params.id, req.user._id, "ADMIN");
  if (check.status) return sendAccessError(res, check);

  const { name, description } = req.body;
  const project = check.project;

  if (name !== undefined) {
    if (!name.trim())
      return res.status(400).json({ message: "name cannot be empty" });
    project.name = name.trim();
  }
  if (description !== undefined) project.description = description.trim();

  await project.save();
  res.json({ project });
};