const Project = require("../models/Project");
const Counter = require("../models/Counter");

function prefixFor(name) {
  const word = (name || "ISSUE").trim().split(/\s+/)[0];
  return word.slice(0, 3).toUpperCase();
}

async function nextIssueKey(projectId) {
  const project = await Project.findById(projectId).select("name prefix");
  if (!project.prefix) {
    project.prefix = prefixFor(project.name);
    await project.save();
  }
  const doc = await Counter.findByIdAndUpdate(`issue:${projectId}`, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return `${project.prefix}-${100 + doc.seq}`;
}

module.exports = { nextIssueKey, prefixFor };
