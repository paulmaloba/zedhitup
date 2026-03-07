// routes/notifications.js
const router = require("express").Router();
const db = require("../database");
const { requireAuth } = require("../middleware/auth");

router.get("/", requireAuth, (req, res) => {
  const notifs = db.prepare(
    "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50"
  ).all(req.user.id);
  const unread = notifs.filter(n => !n.read).length;
  res.json({ notifications: notifs, unread });
});

router.put("/read", requireAuth, (req, res) => {
  db.prepare("UPDATE notifications SET read = 1 WHERE user_id = ?").run(req.user.id);
  res.json({ message: "All marked as read" });
});

router.put("/:id/read", requireAuth, (req, res) => {
  db.prepare("UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
  res.json({ message: "Marked as read" });
});

module.exports = router;
