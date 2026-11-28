const Notification = require("../models/Notification");
const mongoose = require("mongoose");

// GET /api/notifications: newest first, with the unread count
exports.listNotifications = async (req, res) => {
  const items = await Notification.find({ recipient: req.user._id })
    .sort({ createdAt: -1 })
    .limit(50);
  const unread = await Notification.countDocuments({
    recipient: req.user._id,
    readAt: null,
  });
  res.json({ notifications: items, unread });
};

// PATCH /api/notifications/:id/read
exports.markRead = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: "Notification not found" });
  }
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { readAt: new Date() },
    { new: true },
  );
  if (!notification) {
    return res.status(404).json({ message: "Notification not found" });
  }
  res.json({ notification });
};

// POST /api/notifications/read-all
exports.markAllRead = async (req, res) => {
  await Notification.updateMany(
    { recipient: req.user._id, readAt: null },
    { readAt: new Date() },
  );
  res.json({ message: "All notifications marked read" });
};
