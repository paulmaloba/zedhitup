// middleware/auth.js
const jwt = require("jsonwebtoken");
const db = require("../database");

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";

/**
 * Verify JWT and attach req.user
 */
function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required" });
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.prepare("SELECT id, name, email, type, bio, genre, profile_color, joined_at, last_activity, label_id, approved FROM users WHERE id = ?").get(payload.sub);
    if (!user) return res.status(401).json({ error: "User not found" });
    req.user = user;
    next();
  } catch (e) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

/**
 * Optional auth — doesn't fail but attaches user if token present
 */
function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith("Bearer ")) {
    try {
      const payload = jwt.verify(header.slice(7), JWT_SECRET);
      req.user = db.prepare("SELECT id, name, email, type, label_id FROM users WHERE id = ?").get(payload.sub);
    } catch (_) {}
  }
  next();
}

function generateToken(userId) {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "30d" });
}

module.exports = { requireAuth, optionalAuth, generateToken };
