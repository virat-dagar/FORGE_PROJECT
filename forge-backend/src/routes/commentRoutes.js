const express = require("express");
const {
  listComments,
  createComment,
  updateComment,
} = require("../controllers/commentController");
const requireAuth = require("../middleware/requireAuth");

const router = express.Router();

router.get("/tasks/:taskId/comments", requireAuth, listComments);
router.post("/tasks/:taskId/comments", requireAuth, createComment);
router.patch("/comments/:commentId", requireAuth, updateComment);

module.exports = router;
