const Counter = require("../models/Counter");

// Returns the next comment code for a project, e.g. "001", "002"
async function nextCommentCode(projectId) {
  const doc = await Counter.findByIdAndUpdate(
    `comment:${projectId}`,
    { $inc: { seq: 1 } },
    { new: true, upsert: true },
  );
  return String(doc.seq).padStart(3, "0");
}

module.exports = { nextCommentCode };
