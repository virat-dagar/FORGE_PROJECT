const User = require("../models/User");
const Membership = require("../models/Membership");
const { assertProjectAccess, sendAccessError } = require("../utils/access");
const { recordActivity } = require("../utils/activity");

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

  // Invites go to existing accounts only, for now
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user)
    return res.status(404).json({ message: "No user with that email" });

  const exists = await Membership.findOne({
    project: req.params.id,
    user: user._id,
  });
  if (exists) return res.status(409).json({ message: "Already a member" });

  const membership = await Membership.create({
    project: req.params.id,
    user: user._id,
    role,
  });
  await recordActivity({
    projectId: req.params.id,
    actor: req.user._id,
    actorName: req.user.name,
    action: "MEMBER_INVITED",
    entityType: "MEMBERSHIP",
    entityId: membership._id,
    summary: `${req.user.name} invited ${user.name} as ${role}`,
  });

  res
    .status(201)
    .json({
      membership: {
        ...membership.toObject(),
        user: { _id: user._id, name: user.name, email: user.email },
      },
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
