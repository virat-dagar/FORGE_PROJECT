const User = require("../models/User");
const Membership = require("../models/Membership");
const { assertProjectAccess, sendAccessError } = require("../utils/access");
const { recordActivity } = require("../utils/activity");
const mongoose = require("mongoose");
const { notify } = require("../utils/notify");

exports.listMembers = async (req, res) => {
  const check = await assertProjectAccess(
    req.params.id,
    req.user._id,
    "VIEWER",
  );
  if (check.status) return sendAccessError(res, check);

  const members = await Membership.find({ project: req.params.id })
    .populate("user", "name email")
    .sort({ createdAt: 1 });

  res.json({ members });
};

exports.inviteMember = async (req, res) => {
  const check = await assertProjectAccess(req.params.id, req.user._id, "ADMIN");
  if (check.status) return sendAccessError(res, check);

  const { email, role = "MEMBER" } = req.body;
  if (!email) return res.status(400).json({ message: "email is required" });
  if (!["ADMIN", "MEMBER", "VIEWER"].includes(role)) {
    return res
      .status(400)
      .json({ message: "role must be ADMIN, MEMBER or VIEWER" });
  }

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user)
    return res.status(404).json({ message: "No user with that email" });

  const exists = await Membership.findOne({
    project: req.params.id,
    user: user._id,
  });
  if (exists) {
    return res
      .status(409)
      .json({ message: "Already a member or already invited" });
  }

  const membership = await Membership.create({
    project: req.params.id,
    user: user._id,
    role,
    status: "PENDING",
    invitedBy: req.user._id,
  });

  res.status(201).json({ membership });

  await recordActivity({
    projectId: req.params.id,
    actor: req.user._id,
    actorName: req.user.name,
    action: "MEMBER_INVITED",
    entityType: "MEMBERSHIP",
    entityId: membership._id,
    summary: `${req.user.name} invited ${user.name} as ${role}`,
  });

  await notify({
    recipients: [user._id],
    actorId: req.user._id,
    projectId: req.params.id,
    type: "INVITED",
    summary: `${req.user.name} invited you to a project as ${role}`,
  });
};

exports.removeMember = async (req, res) => {
  const check = await assertProjectAccess(req.params.id, req.user._id, "ADMIN");
  if (check.status) return sendAccessError(res, check);

  const target = await Membership.findOne({
    project: req.params.id,
    user: req.params.userId,
  });
  if (!target) return res.status(404).json({ message: "Member not found" });
  if (target.role === "OWNER") {
    return res.status(403).json({ message: "The owner cannot be removed" });
  }

  await target.deleteOne();
  const removed = await User.findById(req.params.userId).select("name");
  await recordActivity({
    projectId: req.params.id,
    actor: req.user._id,
    actorName: req.user.name,
    action: "MEMBER_REMOVED",
    entityType: "MEMBERSHIP",
    entityId: req.params.userId,
    summary: `${req.user.name} removed ${removed?.name || "a member"}`,
  });
  res.json({ message: "Member removed" });
};

// Invitee lists their pending invites
exports.listMyInvites = async (req, res) => {
  const invites = await Membership.find({ user: req.user._id, status: "PENDING" })
    .populate("project", "name description")
    .sort({ createdAt: -1 });
  res.json({ invites });
};

// Invitee accepts or declines. Only the invitee can respond.
exports.respondToInvite = async (req, res) => {
  const { id } = req.params;
  const { action } = req.body; // "ACCEPT" or "DECLINE"

  if (!["ACCEPT", "DECLINE"].includes(action)) {
    return res.status(400).json({ message: "action must be ACCEPT or DECLINE" });
  }
  if (!mongoose.isValidObjectId(id)) {
    return res.status(404).json({ message: "Invite not found" });
  }

  const membership = await Membership.findOne({
    _id: id,
    user: req.user._id,
    status: "PENDING",
  });
  if (!membership) return res.status(404).json({ message: "Invite not found" });

  const projectId = membership.project;
  const actionWord = action === "ACCEPT" ? "accepted" : "declined";

  if (action === "ACCEPT") {
    membership.status = "ACCEPTED";
    await membership.save();
  } else {
    await membership.deleteOne();
  }

  res.json({ message: `Invite ${actionWord}` });

  await recordActivity({
    projectId,
    actor: req.user._id,
    actorName: req.user.name,
    action: action === "ACCEPT" ? "INVITE_ACCEPTED" : "INVITE_DECLINED",
    entityType: "MEMBERSHIP",
    entityId: membership._id,
    summary: `${req.user.name} ${actionWord} the invite`,
  });
};
