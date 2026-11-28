const mongoose = require("mongoose");
const Task = require("../models/Task");

// True if `targetId` can be reached by following dependsOn from any id in `startIds`
async function reaches(startIds, targetId) {
  const seen = new Set();
  const queue = startIds.map(String);
  while (queue.length) {
    const id = queue.shift();
    if (id === String(targetId)) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    const t = await Task.findById(id).select("dependsOn");
    if (t) queue.push(...t.dependsOn.map(String));
  }
  return false;
}

// Returns an error message, or null if the dependency list is valid
async function validateDependencies(projectId, taskId, depIds) {
  if (!Array.isArray(depIds)) return "dependsOn must be a list of task ids";

  for (const id of depIds) {
    if (!mongoose.isValidObjectId(id))
      return "dependsOn contains an invalid task id";
  }

  const unique = [...new Set(depIds.map(String))];

  if (taskId && unique.includes(String(taskId))) {
    return "A task cannot depend on itself";
  }

  const found = await Task.countDocuments({
    _id: { $in: unique },
    project: projectId,
  });
  if (found !== unique.length) {
    return "Every dependency must be a task in this project";
  }

  if (taskId && (await reaches(unique, taskId))) {
    return "This dependency would create a cycle";
  }

  return null;
}

// Returns the titles of dependencies that are not DONE. Empty array means unblocked.
async function getBlockers(taskId) {
  const task = await Task.findById(taskId).select("dependsOn");
  if (!task || task.dependsOn.length === 0) return [];
  const blockers = await Task.find({
    _id: { $in: task.dependsOn },
    status: { $ne: "DONE" },
  }).select("title");
  return blockers.map((b) => b.title);
}

module.exports = { validateDependencies, getBlockers };