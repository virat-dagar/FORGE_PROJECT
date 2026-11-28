const Activity = require("../models/Activity");

// Required lazily to avoid a circular import: socket -> access -> activity -> socket
async function recordActivity({
  projectId,
  actor,
  actorName,
  action,
  entityType,
  entityId,
  summary,
}) {
  const entry = await Activity.create({
    project: projectId,
    actor: actor || null,
    actorName: actorName || "Unknown",
    action,
    entityType,
    entityId: entityId ? String(entityId) : null,
    summary,
  });

  const { emitToProject } = require("../socket");
  emitToProject(projectId, "ACTIVITY_CREATED", { activity: entry });
  return entry;
}

module.exports = { recordActivity };
