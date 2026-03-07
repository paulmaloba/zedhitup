// routes/users.js
const router = require("express").Router();
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const { v4: uuidv4 } = require("uuid");
const db = require("../database");
const { requireAuth, optionalAuth } = require("../middleware/auth");

const UPLOADS_DIR = process.env.UPLOADS_DIR || "./uploads";

const picUpload = multer({
  storage: multer.diskStorage({
    destination: (_, __, cb) => cb(null, path.join(UPLOADS_DIR, "artwork")),
    filename: (_, file, cb) => cb(null, `pic-${uuidv4()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only image files allowed (JPG, PNG, WebP)"));
  },
}).single("picture");

// ─── HELPERS ────────────────────────────────────────────────────────────────────
function buildUser(id, viewerId = null) {
  const user = db.prepare(
    "SELECT id,name,email,type,bio,genre,profile_color,profile_pic,joined_at,last_activity,label_id,approved FROM users WHERE id=?"
  ).get(id);
  if (!user) return null;

  const followerCount  = db.prepare("SELECT COUNT(*) as c FROM follows WHERE following_id = ?").get(id).c;
  const followingCount = db.prepare("SELECT COUNT(*) as c FROM follows WHERE follower_id = ?").get(id).c;
  const songCount      = db.prepare("SELECT COUNT(*) as c FROM songs WHERE artist_id = ?").get(id).c;
  const totalDownloads = db.prepare("SELECT COALESCE(SUM(downloads),0) as t FROM songs WHERE artist_id = ?").get(id).t;
  const isFollowing    = viewerId ? !!db.prepare("SELECT 1 FROM follows WHERE follower_id=? AND following_id=?").get(viewerId, id) : false;
  const label          = user.label_id ? db.prepare("SELECT id,name FROM labels WHERE id=?").get(user.label_id) : null;
  const unreadNotifs   = db.prepare("SELECT COUNT(*) as c FROM notifications WHERE user_id=? AND read=0").get(id).c;

  return { ...user, followerCount, followingCount, songCount, totalDownloads, isFollowing, label, unreadNotifs };
}

// ─── LIST USERS ────────────────────────────────────────────────────────────────
router.get("/", optionalAuth, (req, res) => {
  const { type, search } = req.query;
  let q = "SELECT id FROM users WHERE 1=1";
  const params = [];
  if (type)   { q += " AND type = ?";       params.push(type); }
  if (search) { q += " AND name LIKE ?";    params.push(`%${search}%`); }
  q += " AND (type != 'label' OR approved = 1)";
  const users = db.prepare(q).all(...params)
    .map(r => buildUser(r.id, req.user?.id)).filter(Boolean);
  res.json(users);
});

// ─── GET ONE USER ──────────────────────────────────────────────────────────────
router.get("/:id", optionalAuth, (req, res) => {
  const user = buildUser(req.params.id, req.user?.id);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json(user);
});

// ─── UPDATE PROFILE (name, bio, genre, profile picture) ────────────────────────
router.put("/:id", requireAuth, (req, res, next) => {
  if (req.user.id !== req.params.id) return res.status(403).json({ error: "Forbidden" });

  picUpload(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    try {
      const { name, bio, genre } = req.body;

      const updates = [];
      const vals    = [];

      if (name  !== undefined && name.trim())  { updates.push("name = ?");  vals.push(name.trim()); }
      if (bio   !== undefined)                  { updates.push("bio = ?");   vals.push(bio); }
      if (genre !== undefined)                  { updates.push("genre = ?"); vals.push(genre); }

      if (req.file) {
        const newPicPath = `/uploads/artwork/${req.file.filename}`;
        updates.push("profile_pic = ?");
        vals.push(newPicPath);

        // Delete old profile pic from disk if it exists
        const oldUser = db.prepare("SELECT profile_pic FROM users WHERE id=?").get(req.params.id);
        if (oldUser?.profile_pic) {
          const oldFull = path.resolve(UPLOADS_DIR, oldUser.profile_pic.replace("/uploads/", ""));
          if (fs.existsSync(oldFull)) fs.unlink(oldFull, () => {});
        }
      }

      if (updates.length === 0) return res.status(400).json({ error: "Nothing to update" });

      vals.push(req.params.id);
      db.prepare(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`).run(...vals);

      res.json(buildUser(req.params.id, req.params.id));
    } catch (err) { next(err); }
  });
});

// ─── FOLLOW / UNFOLLOW ─────────────────────────────────────────────────────────
router.post("/:id/follow", requireAuth, (req, res, next) => {
  try {
    const targetId = req.params.id;
    if (targetId === req.user.id) return res.status(400).json({ error: "Cannot follow yourself" });

    const target = db.prepare("SELECT id, name FROM users WHERE id = ?").get(targetId);
    if (!target) return res.status(404).json({ error: "User not found" });

    const existing = db.prepare(
      "SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?"
    ).get(req.user.id, targetId);

    if (existing) {
      db.prepare("DELETE FROM follows WHERE follower_id = ? AND following_id = ?").run(req.user.id, targetId);
      return res.json({ following: false });
    }

    db.prepare("INSERT INTO follows (follower_id, following_id) VALUES (?, ?)").run(req.user.id, targetId);
    db.prepare("INSERT INTO notifications (id, user_id, text, type) VALUES (?, ?, ?, ?)").run(
      uuidv4(), targetId, `${req.user.name} started following you`, "follow"
    );
    res.json({ following: true });
  } catch (err) { next(err); }
});

// ─── FOLLOWERS / FOLLOWING ─────────────────────────────────────────────────────
router.get("/:id/followers", optionalAuth, (req, res) => {
  const rows = db.prepare("SELECT follower_id as id FROM follows WHERE following_id = ?").all(req.params.id);
  res.json(rows.map(r => buildUser(r.id, req.user?.id)).filter(Boolean));
});

router.get("/:id/following", optionalAuth, (req, res) => {
  const rows = db.prepare("SELECT following_id as id FROM follows WHERE follower_id = ?").all(req.params.id);
  res.json(rows.map(r => buildUser(r.id, req.user?.id)).filter(Boolean));
});

module.exports = router;
