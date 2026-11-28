const express = require("express");
const {
  createProject,
  listProjects,
  getProject,
  deleteProject,
} = require("../controllers/projectController");
const {
  listMembers,
  inviteMember,
  removeMember,
} = require("../controllers/membershipController");
const requireAuth = require("../middleware/requireAuth");

const router = express.Router();
router.use(requireAuth);

router.post("/", createProject);
router.get("/", listProjects);
router.get("/:id", getProject);
router.delete("/:id", deleteProject);

router.get("/:id/members", listMembers);
router.post("/:id/members", inviteMember);
router.delete("/:id/members/:userId", removeMember);

module.exports = router;
