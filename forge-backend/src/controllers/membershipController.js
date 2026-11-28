const User = require("../models/User");
const Membership = require("../models/Membership");
const { assertProjectAccess, sendAccessError } = require("../utils/access");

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
  res.json({ message: "Member removed" });
};
