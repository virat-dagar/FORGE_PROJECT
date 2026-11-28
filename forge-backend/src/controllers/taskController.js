const mongoose = require("mongoose");
const Task = require("../models/Task");
const { emitToProject } = require("../socket");
const { assertProjectAccess, sendAccessError } = require("../utils/access");

exports.createTask = async (req, res) => {
  const { projectId } = req.params;
  const { title, dependsOn = [] } = req.body;

  if (!title || !title.trim()) {
    return res.status(400).json({ message: "title is required" });
  }

  const check = await assertProjectAccess(projectId, req.user._id, "MEMBER");
  if (check.status) return sendAccessError(res, check);

  const task = await Task.create({
    title,
    project: projectId,
    createdBy: req.user._id,
    dependsOn,
  });

  emitToProject(projectId, "TASK_CREATED", { task });
  res.status(201).json({ task });
};

exports.listTasks = async (req, res) => {
  const check = await assertProjectAccess(
    req.params.projectId,
    req.user._id,
    "VIEWER",
  );
  if (check.status) return sendAccessError(res, check);

  const tasks = await Task.find({ project: req.params.projectId }).sort({
    createdAt: 1,
  });
  res.json({ tasks });
};

exports.updateTask = async (req, res) => {
  const { taskId } = req.params;
  const { status, title } = req.body;

  if (!mongoose.isValidObjectId(taskId)) {
    return res.status(404).json({ message: "Task not found" });
  }

  const task = await Task.findById(taskId);
  if (!task) return res.status(404).json({ message: "Task not found" });

  const check = await assertProjectAccess(task.project, req.user._id, "MEMBER");
  if (check.status) return sendAccessError(res, check);

  if (status !== undefined) task.status = status;
  if (title !== undefined) task.title = title;

  try {
    await task.save();
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }

  emitToProject(task.project, "TASK_UPDATED", { task });
  res.json({ task });
};
