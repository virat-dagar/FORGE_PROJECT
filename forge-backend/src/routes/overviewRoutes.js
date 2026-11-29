const express = require("express");
const { getOverview } = require("../controllers/overviewController");
const requireAuth = require("../middleware/requireAuth");

const router = express.Router();
router.get("/overview", requireAuth, getOverview);

module.exports = router;
