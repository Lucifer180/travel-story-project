const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/user.model");
const config = require("../config");
const publicUser = require("../lib/publicUser");

function signToken(userId) {
    if (!config.jwtSecret) {
        throw new Error("ACCESS_TOKEN_SECRET is not set in backend/.env - add it and restart the server");
    }
    return jwt.sign({ userId }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

const normalizeEmail = (email) => (typeof email === "string" ? email.trim().toLowerCase() : "");

const isConfiguredAdmin = (email) => config.adminEmails.includes(email);

// POST /create-account
async function createAccount(req, res) {
    const { fullName, password } = req.body;
    const email = normalizeEmail(req.body.email);
    if (!fullName || !email || !password) {
        return res.status(400).json({ error: true, message: "All fields are required" });
    }

    const isUser = await User.findOne({ email });
    if (isUser) {
        return res.status(400).json({ error: true, message: "user already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({
        fullName,
        email,
        password: hashedPassword,
        role: isConfiguredAdmin(email) ? "admin" : "user",
        lastLoginAt: new Date(),
    });
    await user.save();

    return res.status(201).json({
        error: false,
        user: publicUser(user),
        accessToken: signToken(user._id),
        message: "registration Successfull",
    });
}

// POST /login
async function login(req, res) {
    const { password } = req.body;
    const email = normalizeEmail(req.body.email);
    if (!email || !password) {
        return res.status(400).json({ error: true, message: "Email and password are required" });
    }

    const user = await User.findOne({ email });
    // Same message for unknown email and wrong password so the endpoint
    // can't be used to discover which emails are registered
    if (!user) {
        return res.status(400).json({ error: true, message: "Invalid credentials" });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
        return res.status(400).json({ error: true, message: "Invalid credentials" });
    }

    if (user.isActive === false) {
        return res.status(403).json({ error: true, message: "This account has been disabled. Contact an admin." });
    }

    // Emails listed in ADMIN_EMAILS are always admins
    if (isConfiguredAdmin(email)) user.role = "admin";
    user.lastLoginAt = new Date();
    await user.save();

    return res.status(200).json({
        error: false,
        message: "Login successful",
        user: publicUser(user),
        accessToken: signToken(user._id),
    });
}

module.exports = { createAccount, login, isConfiguredAdmin };
