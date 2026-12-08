const express = require("express");
const asyncHandler = require("../utils/asyncHandler");
const { authenticateToken, requireAdmin } = require("../middlewares/auth.middleware");
const adminController = require("../controllers/admin.controller");

const router = express.Router();

router.use("/admin", authenticateToken, requireAdmin);

router.get("/admin/permissions", asyncHandler(adminController.listPermissions));
router.get("/admin/users", asyncHandler(adminController.listUsers));
router.patch("/admin/users/:id", asyncHandler(adminController.updateUser));
router.delete("/admin/users/:id", asyncHandler(adminController.deleteUser));

module.exports = router;
