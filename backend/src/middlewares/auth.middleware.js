const jwt = require("jsonwebtoken");
const config = require("../config");
const User = require("../models/user.model");
const { effectivePermissions } = require("../lib/permissions");

// Verifies the Bearer token, then loads the account so role, permission and
// disabled-account changes take effect at once, not only after the next login.
// Sets req.user = { userId, role, permissions }.
async function authenticateToken(req, res, next) {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];
    if (!token) return res.sendStatus(401);

    let payload;
    try {
        payload = jwt.verify(token, config.jwtSecret);
    } catch {
        return res.sendStatus(401);
    }

    try {
        const user = await User.findById(payload.userId).select("role permissions isActive").lean();
        if (!user) return res.sendStatus(401);
        if (user.isActive === false) {
            return res.status(403).json({ error: true, message: "This account has been disabled. Contact an admin." });
        }
        req.user = { userId: payload.userId, role: user.role || "user", permissions: effectivePermissions(user) };
        next();
    } catch (err) {
        next(err);
    }
}

// Use after authenticateToken
function requireAdmin(req, res, next) {
    if (req.user?.role !== "admin") {
        return res.status(403).json({ error: true, message: "Admins only" });
    }
    next();
}

// Use after authenticateToken, e.g. requirePermission("deleteStories")
function requirePermission(permission) {
    return (req, res, next) => {
        if (!req.user?.permissions?.[permission]) {
            return res.status(403).json({ error: true, message: "You don't have permission to do this. Ask an admin." });
        }
        next();
    };
}

module.exports = { authenticateToken, requireAdmin, requirePermission };
