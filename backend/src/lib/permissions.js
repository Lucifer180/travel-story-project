// What a user may do. Every user has a value for each key; admins can turn
// them on or off per user from the Admin page. Admins always have all of them.
const PERMISSIONS = {
    createStories: "Create new stories",
    editStories: "Edit stories, photos and favourites",
    deleteStories: "Delete stories",
    shareStories: "Share stories with a public link",
    uploadImages: "Upload images",
    useAI: "Use AI suggestions and story polish",
};

const PERMISSION_KEYS = Object.keys(PERMISSIONS);
const ROLES = ["user", "admin"];

// Every permission on, the default for a new account
const defaultPermissions = () => Object.fromEntries(PERMISSION_KEYS.map((key) => [key, true]));

// The permissions that actually apply: admins get everything, otherwise the
// stored values (a key missing on an older account counts as allowed).
function effectivePermissions(user) {
    const stored = user.permissions || {};
    return Object.fromEntries(
        PERMISSION_KEYS.map((key) => [key, user.role === "admin" || stored[key] !== false]),
    );
}

module.exports = { PERMISSIONS, PERMISSION_KEYS, ROLES, defaultPermissions, effectivePermissions };
