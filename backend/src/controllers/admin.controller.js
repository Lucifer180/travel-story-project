const mongoose = require("mongoose");
const User = require("../models/user.model");
const TravelStory = require("../models/travelStory.model");
const publicUser = require("../lib/publicUser");
const { PERMISSIONS, PERMISSION_KEYS, ROLES } = require("../lib/permissions");
const { isConfiguredAdmin } = require("./auth.controller");
const { removeImageFile } = require("./story.controller");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// GET /admin/permissions - the list of permissions and roles, for the Admin page
async function listPermissions(req, res) {
    res.json({
        roles: ROLES,
        permissions: PERMISSION_KEYS.map((key) => ({ key, label: PERMISSIONS[key] })),
    });
}

// GET /admin/users - every account, with how many stories each has written
async function listUsers(req, res) {
    const [users, counts] = await Promise.all([
        User.find().sort({ createdOn: -1 }),
        TravelStory.aggregate([{ $group: { _id: "$userId", count: { $sum: 1 } } }]),
    ]);
    const storyCounts = new Map(counts.map((c) => [String(c._id), c.count]));

    res.json({
        users: users.map((user) => ({
            ...publicUser(user),
            storyCount: storyCounts.get(String(user._id)) || 0,
            lockedAdmin: isConfiguredAdmin(user.email),
        })),
    });
}

// Would this change leave the system with no active admin?
async function removesLastAdmin(user) {
    const otherAdmins = await User.countDocuments({ _id: { $ne: user._id }, role: "admin", isActive: { $ne: false } });
    return otherAdmins === 0;
}

// PATCH /admin/users/:id { fullName?, email?, role?, isActive?, permissions?: { key: bool } }
async function updateUser(req, res) {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(404).json({ error: true, message: "User not found" });

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ error: true, message: "User not found" });

    const { fullName, email, role, isActive, permissions } = req.body;
    const isSelf = String(user._id) === String(req.user.userId);
    const locked = isConfiguredAdmin(user.email);

    if (fullName !== undefined) {
        if (typeof fullName !== "string" || !fullName.trim()) {
            return res.status(400).json({ error: true, message: "Full name is required" });
        }
        user.fullName = fullName.trim();
    }

    if (email !== undefined) {
        const newEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
            return res.status(400).json({ error: true, message: "Enter a valid email address" });
        }
        if (newEmail !== user.email) {
            if (locked) {
                return res.status(400).json({ error: true, message: "This admin's email is set in ADMIN_EMAILS on the server and can't be changed here" });
            }
            if (await User.exists({ email: newEmail, _id: { $ne: user._id } })) {
                return res.status(400).json({ error: true, message: "Another account already uses that email" });
            }
            user.email = newEmail;
        }
    }

    const losingAdmin =
        user.role === "admin" && ((role !== undefined && role !== "admin") || isActive === false);
    if (losingAdmin) {
        if (locked) {
            return res.status(400).json({ error: true, message: "This admin is set in ADMIN_EMAILS on the server and can't be demoted or disabled here" });
        }
        if (isSelf) {
            return res.status(400).json({ error: true, message: "You can't remove your own admin access or disable yourself" });
        }
        if (await removesLastAdmin(user)) {
            return res.status(400).json({ error: true, message: "There must be at least one active admin" });
        }
    }

    if (role !== undefined) {
        if (!ROLES.includes(role)) return res.status(400).json({ error: true, message: "Unknown role" });
        user.role = role;
    }

    if (isActive !== undefined) {
        if (isSelf && isActive === false) {
            return res.status(400).json({ error: true, message: "You can't disable your own account" });
        }
        user.isActive = Boolean(isActive);
    }

    if (permissions !== undefined) {
        if (!permissions || typeof permissions !== "object") {
            return res.status(400).json({ error: true, message: "Invalid permissions" });
        }
        for (const [key, value] of Object.entries(permissions)) {
            if (!PERMISSION_KEYS.includes(key)) {
                return res.status(400).json({ error: true, message: `Unknown permission: ${key}` });
            }
            user.permissions[key] = Boolean(value);
        }
    }

    await user.save();
    res.json({
        error: false,
        message: "User updated",
        user: { ...publicUser(user), lockedAdmin: isConfiguredAdmin(user.email) },
    });
}

// DELETE /admin/users/:id - deletes the account and all of its stories and photos
async function deleteUser(req, res) {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(404).json({ error: true, message: "User not found" });

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ error: true, message: "User not found" });

    if (String(user._id) === String(req.user.userId)) {
        return res.status(400).json({ error: true, message: "You can't delete your own account here" });
    }
    if (isConfiguredAdmin(user.email)) {
        return res.status(400).json({ error: true, message: "This admin is set in ADMIN_EMAILS on the server and can't be deleted here" });
    }
    if (user.role === "admin" && (await removesLastAdmin(user))) {
        return res.status(400).json({ error: true, message: "There must be at least one active admin" });
    }

    const stories = await TravelStory.find({ userId: user._id });
    await TravelStory.deleteMany({ userId: user._id });
    stories.forEach((story) =>
        [story.imageUrl, story.memorableImage, ...story.gallery].forEach(removeImageFile),
    );
    await user.deleteOne();

    res.json({ error: false, message: `Deleted ${user.email} and ${stories.length} stories` });
}

module.exports = { listPermissions, listUsers, updateUser, deleteUser };
