const mongoose = require("mongoose");
const Comment = require("../models/Comment");
const Task = require("../models/Task");
const { emitToProject } = require("../socket");
const { recordActivity } = require("../utils/activity");
const { nextCommentCode } = require("../utils/sequence");
const { assertProjectAccess, sendAccessError } = require("../utils/access");
const { notify } = require("../utils/notify");

exports.listComments = async (req, res) => {
  const { taskId } = req.params;
  if (!mongoose.isValidObjectId(taskId))
    return res.status(404).json({ message: "Task not found" });

  const task = await Task.findById(taskId);
  if (!task) return res.status(404).json({ message: "Task not found" });

  const check = await assertProjectAccess(task.project, req.user._id, "VIEWER");
  if (check.status) return sendAccessError(res, check);

  const comments = await Comment.find({ task: task._id }).sort({ code: 1 });
  res.json({ comments });
};

exports.createComment = async (req, res) => {
  const { taskId } = req.params;
  const { body } = req.body;

  if (!mongoose.isValidObjectId(taskId))
    return res.status(404).json({ message: "Task not found" });
  if (!body || !body.trim())
    return res.status(400).json({ message: "body is required" });

  const task = await Task.findById(taskId);
  if (!task) return res.status(404).json({ message: "Task not found" });

  const check = await assertProjectAccess(task.project, req.user._id, "MEMBER");
  if (check.status) return sendAccessError(res, check);

  const code = await nextCommentCode(task.project);
  const comment = await Comment.create({
    code,
    project: task.project,
    task: task._id,
    author: req.user._id,
    authorName: req.user.name,
    body,
  });

  emitToProject(task.project, "COMMENT_CREATED", { comment });
  await recordActivity({
    projectId: task.project,
    actor: req.user._id,
    actorName: req.user.name,
    action: "COMMENT_ADDED",
    entityType: "COMMENT",
    entityId: comment._id,
    summary: `${req.user.name} added comment ${code}`,
  });

  await notify({
    recipients: [task.createdBy, task.assignee],
    actorId: req.user._id,
    projectId: task.project,
    taskId: task._id,
    type: "COMMENT_ADDED",
    summary: `${req.user.name} commented on "${task.title}"`,
  });

  res.status(201).json({ comment });
};

exports.updateComment = async (req, res) => {
  const { commentId } = req.params;
  const { body } = req.body;

  if (!mongoose.isValidObjectId(commentId))
    return res.status(404).json({ message: "Comment not found" });

  const comment = await Comment.findById(commentId);
  if (!comment) return res.status(404).json({ message: "Comment not found" });

  const check = await assertProjectAccess(
    comment.project,
    req.user._id,
    "MEMBER",
  );
  if (check.status) return sendAccessError(res, check);

  if (!comment.author.equals(req.user._id)) {
    return res
      .status(403)
      .json({ message: "Only the author can edit this comment" });
  }
  if (!body || !body.trim())
    return res.status(400).json({ message: "body is required" });

  comment.body = body.trim();
  comment.editedAt = new Date();
  await comment.save();

  emitToProject(comment.project, "COMMENT_UPDATED", { comment });
  await recordActivity({
    projectId: comment.project,
    actor: req.user._id,
    actorName: req.user.name,
    action: "COMMENT_EDITED",
    entityType: "COMMENT",
    entityId: comment._id,
    summary: `${req.user.name} edited comment ${comment.code}`,
  });

  res.json({ comment });
};
