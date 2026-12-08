const express = require("express");
const asyncHandler = require("../utils/asyncHandler");
const { authenticateToken, requirePermission } = require("../middlewares/auth.middleware");
const aiController = require("../controllers/ai.controller");

const router = express.Router();

router.get("/ai/travel-suggestions", authenticateToken, requirePermission("useAI"), asyncHandler(aiController.getTravelSuggestions));
router.post("/ai/polish-story", authenticateToken, requirePermission("useAI"), asyncHandler(aiController.polishStory));

module.exports = router;
