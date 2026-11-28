const mongoose = require("mongoose");
const Project = require("../models/Project");
const Task = require("../models/Task");
const { emitToProject } = require("../socket");

// Same ownership rule as projects, shared for every task route
async function assertProjectOwner(projectId, userId) {
  if (!mongoose.isValidObjectId(projectId)) return { status: 404 };
  const project = await Project.findById(projectId);
  if (!project) return { status: 404 };
  if (!project.owner.equals(userId)) return { status: 403 };
  return { project };
}

exports.createTask = async (req, res) => {
  const { projectId } = req.params;
  const { title, dependsOn = [] } = req.body;

  if (!title || !title.trim()) {
    return res.status(400).json({ message: "title is required" });
  }

  const check = await assertProjectOwner(projectId, req.user._id);
  if (check.status) {
    const msg =
      check.status === 404
        ? "Project not found"
        : "You do not have access to this project";
    return res.status(check.status).json({ message: msg });
  }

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
  const { projectId } = req.params;

  const check = await assertProjectOwner(projectId, req.user._id);
  if (check.status) {
    const msg =
      check.status === 404
        ? "Project not found"
        : "You do not have access to this project";
    return res.status(check.status).json({ message: msg });
  }

  const tasks = await Task.find({ project: projectId }).sort({ createdAt: 1 });
  res.json({ tasks });
};

exports.updateTask = async (req, res) => {
  const { taskId } = req.params;
  const { status, title } = req.body;

  if (!mongoose.isValidObjectId(taskId)) {
    return res.status(404).json({ message: "Task not found" });
  }

  const task = await Task.findById(taskId);
  if (!task) {
    return res.status(404).json({ message: "Task not found" });
  }

  // Ownership is checked through the parent project, not the task
  const check = await assertProjectOwner(task.project, req.user._id);
  if (check.status) {
    const msg =
      check.status === 404
        ? "Project not found"
        : "You do not have access to this project";
    return res.status(check.status).json({ message: msg });
  }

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
