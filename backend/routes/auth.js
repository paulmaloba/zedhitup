// routes/auth.js
const router = require("express").Router();
const bcrypt = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");
const db = require("../database");
const { generateToken, requireAuth } = require("../middleware/auth");
const { sendLabelApprovalRequest, sendWelcomeEmail } = require("../utils/email");

const COLORS = ["#7CA0FF","#FF9060","#C8A84B","#4CAF80","#E060C0","#60C8E0","#A060FF","#FF6060"];
const randColor = () => COLORS[Math.floor(Math.random() * COLORS.length)];

// ─── REGISTER ──────────────────────────────────────────────────────────────────
router.post("/register", async (req, res, next) => {
  try {
    const { name, email, password, type, bio = "", genre = "" } = req.body;

    if (!name || !email || !password || !type) {
      return res.status(400).json({ error: "name, email, password, and type are required" });
    }
    if (!["listener","artist","label"].includes(type)) {
      return res.status(400).json({ error: "type must be listener, artist, or label" });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }

    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email.toLowerCase().trim());
    if (existing) return res.status(409).json({ error: "Email already registered" });

    const id = uuidv4();
    const hash = await bcrypt.hash(password, 12);
    const approved = type === "label" ? 0 : 1;

    db.prepare(`
      INSERT INTO users (id, name, email, password_hash, type, bio, genre, profile_color, approved)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, name.trim(), email.toLowerCase().trim(), hash, type, bio, genre, randColor(), approved);

    // Create label record if label account
    if (type === "label") {
      const labelId = uuidv4();
      db.prepare("INSERT INTO labels (id, name, user_id) VALUES (?, ?, ?)").run(labelId, name.trim(), id);

      // Notify admins via email
      await sendLabelApprovalRequest({ id, name, email }).catch(console.error);

      return res.status(201).json({
        message: "Label account created. Pending admin approval — you'll be notified by email once approved.",
        pendingApproval: true,
      });
    }

    await sendWelcomeEmail({ name, email, type }).catch(console.error);

    const token = generateToken(id);
    const user = db.prepare("SELECT id, name, email, type, bio, genre, profile_color, joined_at, label_id, approved FROM users WHERE id = ?").get(id);

    res.status(201).json({ token, user });
  } catch (err) { next(err); }
});

// ─── LOGIN ─────────────────────────────────────────────────────────────────────
router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: "Email and password required" });

    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase().trim());
    if (!user) return res.status(401).json({ error: "Invalid email or password" });

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) return res.status(401).json({ error: "Invalid email or password" });

    if (user.type === "label" && !user.approved) {
      return res.status(403).json({ error: "Your Label account is pending admin approval. You'll be notified by email.", pendingApproval: true });
    }

    // Update last_activity
    db.prepare("UPDATE users SET last_activity = datetime('now') WHERE id = ?").run(user.id);

    const token = generateToken(user.id);
    const { password_hash, ...safeUser } = user;

    // Enrich with counts
    const enriched = enrichUser(safeUser);
    res.json({ token, user: enriched });
  } catch (err) { next(err); }
});

// ─── ME ────────────────────────────────────────────────────────────────────────
router.get("/me", requireAuth, (req, res) => {
  db.prepare("UPDATE users SET last_activity = datetime('now') WHERE id = ?").run(req.user.id);
  res.json({ user: enrichUser(req.user) });
});

// ─── APPROVE LABEL (admin endpoint) ───────────────────────────────────────────
router.post("/approve-label/:userId", requireAuth, (req, res, next) => {
  try {
    // Simple admin check — in production use a proper admin role
    const admin = db.prepare("SELECT id FROM users WHERE email = ?").get(process.env.ADMIN_EMAIL || "admin@zedhitup.zm");
    if (!admin || req.user.id !== admin.id) return res.status(403).json({ error: "Admin only" });

    db.prepare("UPDATE users SET approved = 1 WHERE id = ? AND type = 'label'").run(req.params.userId);

    // Notify the label user
    const { v4: uuidv4 } = require("uuid");
    db.prepare("INSERT INTO notifications (id, user_id, text, type) VALUES (?, ?, ?, ?)").run(
      uuidv4(), req.params.userId, "🎉 Your Label account has been approved! Welcome to ZedHitUp.", "approval"
    );

    res.json({ message: "Label approved" });
  } catch (err) { next(err); }
});

function enrichUser(user) {
  const followerCount = db.prepare("SELECT COUNT(*) as c FROM follows WHERE following_id = ?").get(user.id)?.c || 0;
  const followingCount = db.prepare("SELECT COUNT(*) as c FROM follows WHERE follower_id = ?").get(user.id)?.c || 0;
  const songCount = user.type === "artist" ? (db.prepare("SELECT COUNT(*) as c FROM songs WHERE artist_id = ?").get(user.id)?.c || 0) : 0;
  const label = user.label_id ? db.prepare("SELECT id, name FROM labels WHERE id = ?").get(user.label_id) : null;
  const unreadNotifs = db.prepare("SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND read = 0").get(user.id)?.c || 0;

  return { ...user, followerCount, followingCount, songCount, label, unreadNotifs };
}

module.exports = router;
