const { effectivePermissions } = require("./permissions");

// The user fields that are safe to send to the browser
function publicUser(user) {
    return {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role || "user",
        permissions: effectivePermissions(user),
        isActive: user.isActive !== false,
        createdOn: user.createdOn,
        lastLoginAt: user.lastLoginAt || null,
    };
}

module.exports = publicUser;
