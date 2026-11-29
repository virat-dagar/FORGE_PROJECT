const mongoose = require("mongoose");
const Task = require("../models/Task");
const Membership = require("../models/Membership");
const { emitToProject } = require("../socket");
const { assertProjectAccess, sendAccessError } = require("../utils/access");
const { recordActivity } = require("../utils/activity");
const Comment = require("../models/Comment");
const { validateDependencies, getBlockers } = require("../utils/dependencies");
const { notify } = require("../utils/notify");
const TaskVersion = require("../models/TaskVersion");
const { nextIssueKey } = require("../utils/issueKey");
const { validateLabels, LABEL_PALETTE } = require("../utils/labels");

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

// Saves the text a description had before it was overwritten.
async function saveVersion(task, previousText, user) {
  await TaskVersion.create({
    task: task._id,
    project: task.project,
    description: previousText,
    editor: user._id,
    editorName: user.name,
  });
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
    sprint,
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

  const labels = req.body.labels || [];
  const labelError = validateLabels(labels);
  if (labelError) return res.status(400).json({ message: labelError });

  const depError = await validateDependencies(projectId, null, dependsOn);
  if (depError) return res.status(400).json({ message: depError });

  const last = await Task.findOne({ project: projectId, status: "TODO" })
    .sort({ position: -1 })
    .select("position");
  const nextPosition = last ? last.position + 1 : 0;
  const key = await nextIssueKey(projectId);

  const task = await Task.create({
    title,
    description,
    priority: priority || "MEDIUM",
    assignee: assignee || null,
    dueDate: dueDate ? new Date(dueDate) : null,
    project: projectId,
    createdBy: req.user._id,
    dependsOn,
    position: nextPosition,
    key,
    labels,
    sprint: sprint || "",
  });

  emitToProject(projectId, "TASK_CREATED", { task });
  await recordActivity({
    projectId,
    actor: req.user._id,
    actorName: req.user.name,
    action: "TASK_CREATED",
    entityType: "TASK",
    entityId: task._id,
    summary: `${req.user.name} created ${task.key} "${task.title}"`,
  });

  await notify({
    recipients: [assignee],
    actorId: req.user._id,
    projectId,
    taskId: task._id,
    type: "TASK_ASSIGNED",
    summary: `${req.user.name} assigned you "${task.title}"`,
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
  const { title, description, status, priority, assignee, dueDate, dependsOn, labels, sprint } = req.body;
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

  if (labels !== undefined) {
    const labelError = validateLabels(labels);
    if (labelError) return res.status(400).json({ message: labelError });
    task.labels = labels;
  }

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
  const previousDescription = task.description;
  const descriptionChanged =
    description !== undefined && description !== previousDescription;
  if (description !== undefined) task.description = description;
  if (status !== undefined) task.status = status;
  if (priority !== undefined) task.priority = priority;
  if (assignee !== undefined) task.assignee = assignee || null;
  if (dueDate !== undefined) task.dueDate = dueDate ? new Date(dueDate) : null;
  if (sprint !== undefined) task.sprint = String(sprint).trim();

  try {
    await task.save();
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }

  if (descriptionChanged) {
    await saveVersion(task, previousDescription, req.user);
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

  if (assignee !== undefined && task.assignee) {
    await notify({
      recipients: [task.assignee],
      actorId: req.user._id,
      projectId: task.project,
      taskId: task._id,
      type: "TASK_ASSIGNED",
      summary: `${req.user.name} assigned you "${task.title}"`,
    });
  }

  if (status !== undefined) {
    await notify({
      recipients: [task.assignee, task.createdBy],
      actorId: req.user._id,
      projectId: task.project,
      taskId: task._id,
      type: "TASK_STATUS_CHANGED",
      summary: `${req.user.name} moved "${task.title}" to ${task.status.replace("_", " ")}`,
    });
  }

  res.json({ task });
};

// Direct dependents: tasks whose dependsOn includes this task
async function directDependents(taskId, projectId) {
  return Task.find({ project: projectId, dependsOn: taskId }).select("title");
}

// Every task that depends on this one, directly or through a chain
async function allDependents(taskId) {
  const found = new Map();
  let frontier = [taskId];
  while (frontier.length) {
    const next = await Task.find({ dependsOn: { $in: frontier } }).select("title");
    frontier = [];
    for (const t of next) {
      const key = String(t._id);
      if (key === String(taskId) || found.has(key)) continue;
      found.set(key, t);
      frontier.push(key);
    }
  }
  return [...found.values()];
}

exports.listDependents = async (req, res) => {
  const { taskId } = req.params;
  if (!mongoose.isValidObjectId(taskId)) {
    return res.status(404).json({ message: "Task not found" });
  }

  const task = await Task.findById(taskId);
  if (!task) return res.status(404).json({ message: "Task not found" });

  const check = await assertProjectAccess(task.project, req.user._id, "VIEWER");
  if (check.status) return sendAccessError(res, check);

  const dependents = await directDependents(task._id, task.project);
  res.json({
    dependents: dependents.map((d) => ({ _id: d._id, title: d.title })),
  });
};

exports.deleteTask = async (req, res) => {
  const { taskId } = req.params;
  const mode = req.query.mode; // "unlink", "cascade", or absent

  if (!mongoose.isValidObjectId(taskId)) {
    return res.status(404).json({ message: "Task not found" });
  }
  if (mode !== undefined && !["unlink", "cascade"].includes(mode)) {
    return res.status(400).json({ message: "mode must be unlink or cascade" });
  }

  const task = await Task.findById(taskId);
  if (!task) return res.status(404).json({ message: "Task not found" });

  // Deleting needs ADMIN or above
  const check = await assertProjectAccess(task.project, req.user._id, "ADMIN");
  if (check.status) return sendAccessError(res, check);

  const projectId = task.project;
  const dependents = await directDependents(task._id, projectId);

  // Blocked until the caller chooses how to handle dependents
  if (dependents.length > 0 && !mode) {
    return res.status(409).json({
      message: "Other tasks depend on this one",
      dependents: dependents.map((d) => ({ _id: d._id, title: d.title })),
    });
  }

  const actorInfo = { actor: req.user._id, actorName: req.user.name };

  if (mode === "unlink" && dependents.length > 0) {
    const ids = dependents.map((d) => d._id);
    await Task.updateMany({ _id: { $in: ids } }, { $pull: { dependsOn: task._id } });

    const updated = await Task.find({ _id: { $in: ids } });
    for (const t of updated) {
      emitToProject(projectId, "TASK_UPDATED", { task: t });
      await recordActivity({
        projectId,
        ...actorInfo,
        action: "TASK_UPDATED",
        entityType: "TASK",
        entityId: t._id,
        summary: `${req.user.name} unlinked "${t.title}" from "${task.title}"`,
      });
    }
  }

  // Tasks to remove: this one, plus its dependents when cascading
  const doomed = [task];
  if (mode === "cascade") {
    doomed.push(...(await allDependents(task._id)));
  }
  const doomedIds = doomed.map((t) => t._id);

  await Comment.deleteMany({ task: { $in: doomedIds } });
  await Task.deleteMany({ _id: { $in: doomedIds } });

  for (const t of doomed) {
    emitToProject(projectId, "TASK_DELETED", { taskId: t._id });
    const isCascade = String(t._id) !== String(task._id);
    await recordActivity({
      projectId,
      ...actorInfo,
      action: "TASK_DELETED",
      entityType: "TASK",
      entityId: t._id,
      summary: isCascade
        ? `${req.user.name} deleted "${t.title}" (depended on "${task.title}")`
        : `${req.user.name} deleted "${t.title}"`,
    });
  }

  res.json({ message: "Task deleted", deleted: doomedIds.length });
};

// POST /api/tasks/:taskId/move  body: { direction: "UP" | "DOWN" }
exports.moveTask = async (req, res) => {
  const { taskId } = req.params;
  const { direction } = req.body;

  if (!mongoose.isValidObjectId(taskId)) {
    return res.status(404).json({ message: "Task not found" });
  }
  if (!["UP", "DOWN"].includes(direction)) {
    return res.status(400).json({ message: "direction must be UP or DOWN" });
  }

  const task = await Task.findById(taskId);
  if (!task) return res.status(404).json({ message: "Task not found" });

  const check = await assertProjectAccess(task.project, req.user._id, "MEMBER");
  if (check.status) return sendAccessError(res, check);

  // Neighbours in the same column, in display order.
  const column = await Task.find({ project: task.project, status: task.status })
    .sort({ position: 1, createdAt: 1 });
  const index = column.findIndex((item) => String(item._id) === String(task._id));
  const swapWith = direction === "UP" ? column[index - 1] : column[index + 1];

  if (!swapWith) {
    return res.status(400).json({ message: "Already at the edge of the column" });
  }

  // Swap positions. Re-number the whole column first so ties can't stall the swap.
  column.forEach((item, itemIndex) => (item.position = itemIndex));
  const a = task.position;
  task.position = swapWith.position;
  swapWith.position = a;
  await Promise.all([task.save(), swapWith.save()]);

  emitToProject(task.project, "TASK_UPDATED", { task });
  emitToProject(task.project, "TASK_UPDATED", { task: swapWith });

  res.json({ task });
};

// GET /api/tasks/:taskId/versions, newest first
exports.listVersions = async (req, res) => {
  const { taskId } = req.params;
  if (!mongoose.isValidObjectId(taskId)) {
    return res.status(404).json({ message: "Task not found" });
  }
  const task = await Task.findById(taskId);
  if (!task) return res.status(404).json({ message: "Task not found" });

  const check = await assertProjectAccess(task.project, req.user._id, "VIEWER");
  if (check.status) return sendAccessError(res, check);

  const versions = await TaskVersion.find({ task: task._id }).sort({
    createdAt: -1,
  });
  res.json({ versions });
};

// POST /api/tasks/:taskId/versions/:versionId/restore
exports.restoreVersion = async (req, res) => {
  const { taskId, versionId } = req.params;
  if (!mongoose.isValidObjectId(taskId) || !mongoose.isValidObjectId(versionId)) {
    return res.status(404).json({ message: "Version not found" });
  }

  const task = await Task.findById(taskId);
  if (!task) return res.status(404).json({ message: "Task not found" });

  const check = await assertProjectAccess(task.project, req.user._id, "MEMBER");
  if (check.status) return sendAccessError(res, check);

  const version = await TaskVersion.findOne({ _id: versionId, task: task._id });
  if (!version) return res.status(404).json({ message: "Version not found" });

  // The current text is saved first, so a restore can itself be undone.
  const current = task.description;
  task.description = version.description;
  await task.save();
  await saveVersion(task, current, req.user);

  emitToProject(task.project, "TASK_UPDATED", { task });
  res.json({ task });

  await recordActivity({
    projectId: task.project,
    actor: req.user._id,
    actorName: req.user.name,
    action: "TASK_UPDATED",
    entityType: "TASK",
    entityId: task._id,
    summary: `${req.user.name} restored an earlier description of "${task.title}"`,
  });
};
