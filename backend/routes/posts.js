// routes/posts.js
const router = require("express").Router();
const path = require("path");
const multer = require("multer");
const { v4: uuidv4 } = require("uuid");
const db = require("../database");
const { requireAuth, optionalAuth } = require("../middleware/auth");

const UPLOADS_DIR = process.env.UPLOADS_DIR || "./uploads";

const mediaUpload = multer({
  storage: multer.diskStorage({
    destination: (_, __, cb) => cb(null, path.join(UPLOADS_DIR, "posts")),
    filename: (_, file, cb) => cb(null, `${uuidv4()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
}).single("media");

function formatPost(p) {
  const author = db.prepare("SELECT id,name,type,profile_color FROM users WHERE id=?").get(p.author_id);
  const likeCount = db.prepare("SELECT COUNT(*) as c FROM post_likes WHERE post_id=?").get(p.id).c;
  return {
    id: p.id,
    authorId: p.author_id,
    authorName: author?.name,
    authorType: author?.type,
    authorColor: author?.profile_color,
    type: p.type,
    content: p.content,
    mediaPath: p.media_path,
    createdAt: p.created_at,
    likeCount,
    liked: p.liked !== undefined ? !!p.liked : false,
  };
}

// ─── LIST (home feed) ──────────────────────────────────────────────────────────
router.get("/", optionalAuth, (req, res) => {
  const { authorId, limit = 30, offset = 0 } = req.query;

  let q = `
    SELECT p.*,
      ${req.user ? `MAX(CASE WHEN pl.user_id='${req.user.id}' THEN 1 ELSE 0 END)` : "0"} as liked
    FROM posts p
    LEFT JOIN post_likes pl ON p.id = pl.post_id
    WHERE 1=1
  `;
  const params = [];
  if (authorId) { q += " AND p.author_id = ?"; params.push(authorId); }
  q += " GROUP BY p.id ORDER BY p.created_at DESC LIMIT ? OFFSET ?";
  params.push(parseInt(limit), parseInt(offset));

  const posts = db.prepare(q).all(...params);
  res.json(posts.map(formatPost));
});

// ─── CREATE ────────────────────────────────────────────────────────────────────
router.post("/", requireAuth, (req, res, next) => {
  if (!["artist","label"].includes(req.user.type)) {
    return res.status(403).json({ error: "Only artists and labels can post" });
  }
  mediaUpload(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    try {
      const { type = "announcement", content } = req.body;
      if (!content?.trim()) return res.status(400).json({ error: "Post content is required" });

      const validTypes = req.user.type === "artist"
        ? ["announcement"]
        : ["announcement","concert","news"];

      if (!validTypes.includes(type)) {
        return res.status(400).json({ error: `Invalid post type for ${req.user.type} account` });
      }

      const mediaPath = req.file ? `/uploads/posts/${req.file.filename}` : null;
      const id = uuidv4();

      db.prepare("INSERT INTO posts (id, author_id, type, content, media_path) VALUES (?, ?, ?, ?, ?)").run(
        id, req.user.id, type, content.trim(), mediaPath
      );

      db.prepare("UPDATE users SET last_activity = datetime('now') WHERE id = ?").run(req.user.id);

      const post = db.prepare("SELECT *, 0 as liked FROM posts WHERE id = ?").get(id);
      res.status(201).json(formatPost(post));
    } catch (err) { next(err); }
  });
});

// ─── LIKE / UNLIKE ─────────────────────────────────────────────────────────────
router.post("/:id/like", requireAuth, (req, res, next) => {
  try {
    const existing = db.prepare("SELECT 1 FROM post_likes WHERE post_id=? AND user_id=?").get(req.params.id, req.user.id);
    if (existing) {
      db.prepare("DELETE FROM post_likes WHERE post_id=? AND user_id=?").run(req.params.id, req.user.id);
      res.json({ liked: false });
    } else {
      db.prepare("INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)").run(req.params.id, req.user.id);
      res.json({ liked: true });
    }
  } catch (err) { next(err); }
});

// ─── DELETE ────────────────────────────────────────────────────────────────────
router.delete("/:id", requireAuth, (req, res, next) => {
  try {
    const post = db.prepare("SELECT * FROM posts WHERE id=?").get(req.params.id);
    if (!post) return res.status(404).json({ error: "Post not found" });
    if (post.author_id !== req.user.id) return res.status(403).json({ error: "Forbidden" });
    db.prepare("DELETE FROM posts WHERE id=?").run(post.id);
    res.json({ message: "Post deleted" });
  } catch (err) { next(err); }
});

module.exports = router;
