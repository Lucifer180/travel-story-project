const app = require("./src/app");
const config = require("./src/config");
const connectDB = require("./src/config/db");

// Without a JWT secret every login and signup fails with a 500
if (!config.jwtSecret || !config.jwtSecret.trim()) {
    console.warn("\n  WARNING: ACCESS_TOKEN_SECRET is missing or empty in backend/.env.");
    console.warn("  Login and signup will fail until you set it. Generate one with:");
    console.warn("    node -e \"console.log(require('crypto').randomBytes(64).toString('hex'))\"");
    console.warn("  then restart the server.\n");
}

if (config.adminEmails.length === 0) {
    console.warn("  Note: ADMIN_EMAILS is empty in backend/.env, so no account becomes an admin automatically.\n");
}

// The HTTP server starts regardless of the database result, so a DB outage
// shows up as a clear per-request error (and on /health) instead of the
// server silently refusing to boot.
connectDB().catch((err) => {
    console.error("\n  The API is running but the database is NOT connected.");
    console.error("  Reason:", err.message);
    console.error("  Check MONGODB_URI in backend/.env, then restart.\n");
});

app.listen(config.port, () => {
    console.log(`Server listening on http://localhost:${config.port}`);
    console.log(`Health check:      http://localhost:${config.port}/health`);
});
