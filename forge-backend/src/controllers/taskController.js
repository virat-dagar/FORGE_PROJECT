const mongoose = require("mongoose");
const Task = require("../models/Task");
const Membership = require("../models/Membership");
const { emitToProject } = require("../socket");
const { assertProjectAccess, sendAccessError } = require("../utils/access");
const { recordActivity } = require("../utils/activity");
const Comment = require("../models/Comment");
const { validateDependencies, getBlockers } = require("../utils/dependencies");

const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"];

// True if another task in the project already uses this title (case-insensitive)
async function titleTaken(projectId, title, excludeId = null) {
  const query = { project: projectId, title: title.trim() };
  if (excludeId) query._id = { $ne: excludeId };
  return Task.exists(query).collation({ locale: "en", strength: 2 });
}

// Returns an error message, or null if the value is acceptable
async function validateFields(projectId, fields) {
  if (fields.priority !== undefined && !PRIORITIES.includes(fields.priority)) {
    return "priority must be LOW, MEDIUM, HIGH or URGENT";
  }

  if (fields.assignee) {
    if (!mongoose.isValidObjectId(fields.assignee))
      return "assignee is not a valid user";
    const member = await Membership.findOne({
      project: projectId,
      user: fields.assignee,
    });
    if (!member) return "Assignee must be a member of this project";
  }

  if (fields.dueDate) {
    const d = new Date(fields.dueDate);
    if (isNaN(d.getTime())) return "dueDate is not a valid date";
  }

  return null;
}

exports.createTask = async (req, res) => {
  const { projectId } = req.params;
  const {
    title,
    description = "",
    priority,
    assignee = null,
    dueDate = null,
    dependsOn = [],
  } = req.body;

  if (!title || !title.trim()) {
    return res.status(400).json({ message: "title is required" });
  }

  const check = await assertProjectAccess(projectId, req.user._id, "MEMBER");
  if (check.status) return sendAccessError(res, check);

  if (await titleTaken(projectId, title)) {
    return res
      .status(409)
      .json({
        message: "A task with this title already exists in the project",
      });
  }

  const error = await validateFields(projectId, {
    priority,
    assignee,
    dueDate,
  });
  if (error) return res.status(400).json({ message: error });

  const depError = await validateDependencies(projectId, null, dependsOn);
  if (depError) return res.status(400).json({ message: depError });

  const task = await Task.create({
    title,
    description,
    priority: priority || "MEDIUM",
    assignee: assignee || null,
    dueDate: dueDate ? new Date(dueDate) : null,
    project: projectId,
    createdBy: req.user._id,
    dependsOn,
  });

  emitToProject(projectId, "TASK_CREATED", { task });
  await recordActivity({
    projectId,
    actor: req.user._id,
    actorName: req.user.name,
    action: "TASK_CREATED",
    entityType: "TASK",
    entityId: task._id,
    summary: `${req.user.name} created "${task.title}"`,
  });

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
  const { title, description, status, priority, assignee, dueDate, dependsOn } = req.body;
  if (!mongoose.isValidObjectId(taskId)) {
    return res.status(404).json({ message: "Task not found" });
  }

  const task = await Task.findById(taskId);
  if (!task) return res.status(404).json({ message: "Task not found" });

  const check = await assertProjectAccess(task.project, req.user._id, "MEMBER");
  if (check.status) return sendAccessError(res, check);

  const error = await validateFields(task.project, {
    priority,
    assignee,
    dueDate,
  });
  if (error) return res.status(400).json({ message: error });

  if (status === "IN_PROGRESS" || status === "DONE") {
    const blockers = await getBlockers(task._id);
    if (blockers.length > 0) {
      return res.status(400).json({
        message: `Blocked by: ${blockers.join(", ")}`,
        blockers,
      });
    }
  }

  if (dependsOn !== undefined) {
    const adminCheck = await assertProjectAccess(
      task.project,
      req.user._id,
      "ADMIN",
    );
    if (adminCheck.status) return sendAccessError(res, adminCheck);

    const depError = await validateDependencies(
      task.project,
      task._id,
      dependsOn,
    );
    if (depError) return res.status(400).json({ message: depError });

    task.dependsOn = dependsOn;
  }

  if (title !== undefined) {
    if (!title.trim())
      return res.status(400).json({ message: "title cannot be empty" });
    if (await titleTaken(task.project, title, task._id)) {
      return res
        .status(409)
        .json({
          message: "A task with this title already exists in the project",
        });
    }
    task.title = title;
  }
  if (description !== undefined) task.description = description;
  if (status !== undefined) task.status = status;
  if (priority !== undefined) task.priority = priority;
  if (assignee !== undefined) task.assignee = assignee || null;
  if (dueDate !== undefined) task.dueDate = dueDate ? new Date(dueDate) : null;

  try {
    await task.save();
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }

  emitToProject(task.project, "TASK_UPDATED", { task });

  const what =
    status !== undefined
      ? `moved "${task.title}" to ${task.status.replace("_", " ")}`
      : `updated "${task.title}"`;
  await recordActivity({
    projectId: task.project,
    actor: req.user._id,
    actorName: req.user.name,
    action: "TASK_UPDATED",
    entityType: "TASK",
    entityId: task._id,
    summary: `${req.user.name} ${what}`,
  });

  res.json({ task });
};

exports.deleteTask = async (req, res) => {
  const { taskId } = req.params;
  if (!mongoose.isValidObjectId(taskId)) {
    return res.status(404).json({ message: "Task not found" });
  }

  const task = await Task.findById(taskId);
  if (!task) return res.status(404).json({ message: "Task not found" });

  // Deleting a task needs ADMIN or above, not just MEMBER
  const check = await assertProjectAccess(task.project, req.user._id, "ADMIN");
  if (check.status) return sendAccessError(res, check);

  const projectId = task.project;
  const title = task.title;
  await Comment.deleteMany({ task: task._id });
  await task.deleteOne();

  emitToProject(projectId, "TASK_DELETED", { taskId: task._id });
  res.json({ message: "Task deleted" });

  await recordActivity({
    projectId,
    actor: req.user._id,
    actorName: req.user.name,
    action: "TASK_DELETED",
    entityType: "TASK",
    entityId: task._id,
    summary: `${req.user.name} deleted "${title}"`,
  });
};