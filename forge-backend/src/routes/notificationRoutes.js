const express = require("express");
const {
  listNotifications,
  markRead,
  markAllRead,
} = require("../controllers/notificationController");
const requireAuth = require("../middleware/requireAuth");

const router = express.Router();

router.get("/notifications", requireAuth, listNotifications);
router.post("/notifications/read-all", requireAuth, markAllRead);
router.patch("/notifications/:id/read", requireAuth, markRead);

module.exports = router;
