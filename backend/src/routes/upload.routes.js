const express = require("express");
const asyncHandler = require("../utils/asyncHandler");
const { authenticateToken, requirePermission } = require("../middlewares/auth.middleware");
const upload = require("../middlewares/upload.middleware");
const uploadController = require("../controllers/upload.controller");

const router = express.Router();

router.post(
    "/image-upload",
    authenticateToken,
    requirePermission("uploadImages"),
    upload.single("image"),
    asyncHandler(uploadController.uploadImage)
);
router.delete("/delete-image", authenticateToken, requirePermission("uploadImages"), asyncHandler(uploadController.deleteImage));

module.exports = router;
