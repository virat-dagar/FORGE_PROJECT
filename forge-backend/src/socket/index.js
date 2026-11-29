const { Server } = require("socket.io");
const { verifyToken } = require("../utils/jwt");
const { assertProjectAccess } = require("../utils/access");
const User = require("../models/User");

let io = null;

// projectId -> Map(userId -> { name, count })
// count tracks open tabs, so a user appears once no matter how many tabs they have
const presence = new Map();

function addPresence(projectId, userId, name) {
  if (!presence.has(projectId)) presence.set(projectId, new Map());
  const room = presence.get(projectId);
  const entry = room.get(userId) || { name, count: 0 };
  entry.count += 1;
  room.set(userId, entry);
}

function removePresence(projectId, userId) {
  const room = presence.get(projectId);
  if (!room || !room.has(userId)) return;
  const entry = room.get(userId);
  entry.count -= 1;
  if (entry.count <= 0) room.delete(userId);
  if (room.size === 0) presence.delete(projectId);
}

function broadcastPresence(projectId) {
  const room = presence.get(projectId);
  const users = room
    ? [...room.entries()].map(([id, entry]) => ({ _id: id, name: entry.name }))
    : [];
  const payload = { projectId: String(projectId), users };
  if (io) {
    io.to(`project:${projectId}`).emit("PRESENCE_UPDATED", payload);
    io.to(`watch:${projectId}`).emit("PRESENCE_UPDATED", payload);
  }
}

// Number of distinct users currently in a project's room.
function onlineCount(projectId) {
  const room = presence.get(String(projectId));
  return room ? room.size : 0;
}

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: [
        process.env.CLIENT_URL,
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://localhost:5173",
      ],
      credentials: true,
    },
  });

  // Handshake auth: client sends { auth: { token } }
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Not authenticated"));
      const payload = verifyToken(token);
      socket.userId = payload.sub;
      next();
    } catch {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(`user:${socket.userId}`);

    // Projects this socket has joined, so disconnect can clean up.
    socket.joinedProjects = new Set();

    socket.on("overview:watch", async (projectIds, ack) => {
      const allowed = [];
      for (const id of projectIds) {
        const check = await assertProjectAccess(id, socket.userId, "VIEWER");
        if (!check.status) {
          socket.join(`watch:${id}`);
          allowed.push(id);
        }
      }
      ack?.({ ok: true, allowed });
    });

    socket.on("project:join", async (projectId, ack) => {
      const check = await assertProjectAccess(
        projectId,
        socket.userId,
        "VIEWER",
      );
      if (check.status) return ack?.({ ok: false, message: "Access denied" });

      socket.join(`project:${projectId}`);
      socket.joinedProjects.add(projectId);

      const user = await User.findById(socket.userId).select("name");
      addPresence(projectId, socket.userId, user?.name || "Unknown");
      broadcastPresence(projectId);

      ack?.({ ok: true, role: check.membership.role });
    });

    socket.on("project:leave", (projectId) => {
      socket.leave(`project:${projectId}`);
      socket.joinedProjects.delete(projectId);
      removePresence(projectId, socket.userId);
      broadcastPresence(projectId);
    });

    socket.on("disconnect", () => {
      for (const projectId of socket.joinedProjects) {
        removePresence(projectId, socket.userId);
        broadcastPresence(projectId);
      }
    });
  });

  return io;
}

function emitToProject(projectId, event, payload) {
  if (io) io.to(`project:${projectId}`).emit(event, payload);
}

function emitToUser(userId, event, payload) {
  if (io) io.to(`user:${userId}`).emit(event, payload);
}

module.exports = { initSocket, emitToProject, emitToUser, onlineCount };
