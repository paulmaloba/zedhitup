// utils/cron.js — Scheduled background jobs
const cron = require("node-cron");
const { v4: uuidv4 } = require("uuid");
const db = require("../database");
const { sendInactivityReminder } = require("./email");

// ─── INACTIVITY CHECK (runs daily at 9am) ──────────────────────────────────────
cron.schedule("0 9 * * *", async () => {
  console.log("[CRON] Running inactivity check...");

  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString();
  const thirtySevenDaysAgo = new Date(Date.now() - 37 * 86400000).toISOString();

  // Artists/Labels inactive for 30+ days — send reminder notification + email
  const inactive30 = db.prepare(`
    SELECT id, name, email, last_activity, type FROM users
    WHERE type IN ('artist','label')
    AND last_activity < ?
    AND last_activity >= ?
    AND approved = 1
  `).all(thirtyDaysAgo, thirtySevenDaysAgo);

  for (const user of inactive30) {
    const days = Math.floor((Date.now() - new Date(user.last_activity).getTime()) / 86400000);

    // Check if we already sent a reminder in the last 7 days
    const recentReminder = db.prepare(`
      SELECT id FROM notifications WHERE user_id = ? AND type = 'warning' AND created_at > ?
    `).get(user.id, new Date(Date.now() - 7 * 86400000).toISOString());

    if (!recentReminder) {
      db.prepare("INSERT INTO notifications (id, user_id, text, type) VALUES (?, ?, ?, ?)").run(
        uuidv4(), user.id,
        `⚠️ Your account has been inactive for ${days} days. Upload content to avoid suspension.`,
        "warning"
      );
      await sendInactivityReminder({ name: user.name, email: user.email, daysSinceActivity: days }).catch(console.error);
      console.log(`[CRON] Inactivity reminder sent to ${user.name}`);
    }
  }

  console.log(`[CRON] Inactivity check done. Processed ${inactive30.length} users.`);
});

// ─── AUTO-TRENDING (runs every hour) ──────────────────────────────────────────
// Songs with 500+ downloads in the last 7 days get trending status
cron.schedule("0 * * * *", () => {
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();

  // Simple trending: top 10 songs by downloads uploaded in last 30 days
  db.prepare("UPDATE songs SET trending = 0").run();
  const top = db.prepare(`
    SELECT id FROM songs
    WHERE upload_date >= ?
    ORDER BY downloads DESC
    LIMIT 10
  `).all(sevenDaysAgo);

  const markTrending = db.prepare("UPDATE songs SET trending = 1 WHERE id = ?");
  top.forEach(s => markTrending.run(s.id));
});

console.log("⏰ Cron jobs scheduled (inactivity check: daily 9am | trending: hourly)");

module.exports = {};
