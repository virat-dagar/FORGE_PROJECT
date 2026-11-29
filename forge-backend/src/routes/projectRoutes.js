const express = require("express");
const {
  createProject,
  listProjects,
  getProject,
  deleteProject,
  updateProject,
} = require("../controllers/projectController");
const {
  listMembers,
  inviteMember,
  removeMember,
} = require("../controllers/membershipController");
const requireAuth = require("../middleware/requireAuth");

const router = express.Router();
router.use(requireAuth);

const { listActivity } = require("../controllers/activityController");

const {
  listMyInvites,
  respondToInvite,
} = require("../controllers/membershipController");

router.get("/invites", listMyInvites);
router.post("/invites/:id", respondToInvite);

router.post("/", createProject);
router.get("/", listProjects);
router.get("/:id", getProject);
router.delete("/:id", deleteProject);
router.patch("/:id", updateProject);

router.get("/:id/members", listMembers);
router.post("/:id/members", inviteMember);
router.delete("/:id/members/:userId", removeMember);

router.get("/:id/activity", listActivity);
module.exports = router;
