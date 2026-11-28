const Activity = require("../models/Activity");
const { assertProjectAccess, sendAccessError } = require("../utils/access");

// GET /api/projects/:id/activity?limit=50&before=<ISO date>
exports.listActivity = async (req, res) => {
  const check = await assertProjectAccess(
    req.params.id,
    req.user._id,
    "VIEWER",
  );
  if (check.status) return sendAccessError(res, check);

  const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100);
  const query = { project: req.params.id };
  if (req.query.before) {
    const before = new Date(req.query.before);
    if (!isNaN(before.getTime())) query.createdAt = { $lt: before };
  }

  const items = await Activity.find(query).sort({ createdAt: -1 }).limit(limit);
  const nextCursor =
    items.length === limit ? items[items.length - 1].createdAt : null;

  res.json({ activity: items, nextCursor });
};
