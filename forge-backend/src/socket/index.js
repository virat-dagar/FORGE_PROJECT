const { Server } = require("socket.io");
const { verifyToken } = require("../utils/jwt");
const Project = require("../models/Project");

let io = null;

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
    // Client asks to watch a project. Only the owner gets in.
    socket.on("project:join", async (projectId, ack) => {
      try {
        const project = await Project.findById(projectId);
        if (!project || !project.owner.equals(socket.userId)) {
          return ack?.({ ok: false, message: "Access denied" });
        }
        socket.join(`project:${projectId}`);
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false, message: "Invalid project" });
      }
    });

    socket.on("project:leave", (projectId) => {
      socket.leave(`project:${projectId}`);
    });
  });

  return io;
}

function emitToProject(projectId, event, payload) {
  if (io) io.to(`project:${projectId}`).emit(event, payload);
}

module.exports = { initSocket, emitToProject };
