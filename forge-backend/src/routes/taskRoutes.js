const express = require("express");
const {
  createTask,
  listTasks,
  updateTask,
  deleteTask,
  listDependents,
  moveTask,
  listVersions,
  restoreVersion,
} = require("../controllers/taskController");
const requireAuth = require("../middleware/requireAuth");

const router = express.Router();
router.use(requireAuth);

// Nested under a project
router.post("/projects/:projectId/tasks", createTask);
router.get("/projects/:projectId/tasks", listTasks);

// Flat, since a task ID already identifies its project
router.patch("/tasks/:taskId", updateTask);
router.post("/tasks/:taskId/move", requireAuth, moveTask);

router.delete("/tasks/:taskId", requireAuth, deleteTask);

router.get("/tasks/:taskId/dependents", requireAuth, listDependents);
router.get("/tasks/:taskId/versions", requireAuth, listVersions);
router.post("/tasks/:taskId/versions/:versionId/restore", requireAuth, restoreVersion);

module.exports = router;
