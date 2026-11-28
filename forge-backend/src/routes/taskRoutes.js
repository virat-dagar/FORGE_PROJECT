const express = require("express");
const {
  createTask,
  listTasks,
  updateTask,
  deleteTask
} = require("../controllers/taskController");
const requireAuth = require("../middleware/requireAuth");

const router = express.Router();
router.use(requireAuth);

// Nested under a project
router.post("/projects/:projectId/tasks", createTask);
router.get("/projects/:projectId/tasks", listTasks);

// Flat, since a task ID already identifies its project
router.patch("/tasks/:taskId", updateTask);

router.delete("/tasks/:taskId", requireAuth, deleteTask);

module.exports = router;
