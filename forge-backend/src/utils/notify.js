const Notification = require("../models/Notification");
const { emitToUser } = require("../socket");

// Creates one notification per recipient, skipping the actor.
async function notify({ recipients, actorId, projectId, taskId = null, type, summary }) {
  const unique = [...new Set(recipients.filter(Boolean).map(String))].filter(
    (id) => id !== String(actorId),
  );

  for (const recipient of unique) {
    const notification = await Notification.create({
      recipient,
      project: projectId,
      task: taskId,
      type,
      summary,
    });
    emitToUser(recipient, "NOTIFICATION_CREATED", { notification });
  }
}

module.exports = { notify };
