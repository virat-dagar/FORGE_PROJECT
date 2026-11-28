const express = require("express");
const {
  createProject,
  listProjects,
  getProject,
  deleteProject,
} = require("../controllers/projectController");
const requireAuth = require("../middleware/requireAuth");

const router = express.Router();

// Every project route requires a logged-in user
router.use(requireAuth);

router.post("/", createProject);
router.get("/", listProjects);
router.get("/:id", getProject);
router.delete("/:id", deleteProject);

module.exports = router;
