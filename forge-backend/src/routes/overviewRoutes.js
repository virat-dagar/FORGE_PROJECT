const express = require("express");
const {
  getOverview,
  getProgress,
} = require("../controllers/overviewController");const requireAuth = require("../middleware/requireAuth");

const router = express.Router();
router.get("/overview", requireAuth, getOverview);
router.get("/progress", requireAuth, getProgress);

module.exports = router;
