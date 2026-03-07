// routes/labels.js
const router = require("express").Router();
const { v4: uuidv4 } = require("uuid");
const db = require("../database");
const { requireAuth, optionalAuth } = require("../middleware/auth");

// ─── GET LABEL ─────────────────────────────────────────────────────────────────
router.get("/:id", optionalAuth, (req, res) => {
  const label = db.prepare("SELECT l.*, u.name as owner_name, u.bio, u.profile_color FROM labels l JOIN users u ON l.user_id = u.id WHERE l.id = ?").get(req.params.id);
  if (!label) return res.status(404).json({ error: "Label not found" });

  const artists = db.prepare(`
    SELECT u.id, u.name, u.genre, u.profile_color,
           COUNT(DISTINCT s.id) as song_count,
           COUNT(DISTINCT f.follower_id) as follower_count
    FROM users u
    LEFT JOIN songs s ON s.artist_id = u.id
    LEFT JOIN follows f ON f.following_id = u.id
    WHERE u.label_id = ?
    GROUP BY u.id
  `).all(label.id);

  const songs = db.prepare(`
    SELECT s.*, u.name as artist_name, COUNT(sl.user_id) as like_count
    FROM songs s
    JOIN users u ON s.artist_id = u.id
    LEFT JOIN song_likes sl ON sl.song_id = s.id
    WHERE s.label_id = ?
    GROUP BY s.id
    ORDER BY s.downloads DESC
  `).all(label.id);

  const playlists = db.prepare("SELECT * FROM playlists WHERE label_id = ?").all(label.id);

  res.json({ ...label, artists, songs, playlists });
});

// ─── ADD ARTIST TO LABEL ────────────────────────────────────────────────────────
router.post("/:id/artists", requireAuth, (req, res, next) => {
  try {
    if (req.user.type !== "label") return res.status(403).json({ error: "Only label accounts can add artists" });

    const label = db.prepare("SELECT * FROM labels WHERE id = ?").get(req.params.id);
    if (!label) return res.status(404).json({ error: "Label not found" });
    if (label.user_id !== req.user.id) return res.status(403).json({ error: "You don't own this label" });

    const { artistId } = req.body;
    if (!artistId) return res.status(400).json({ error: "artistId required" });

    const artist = db.prepare("SELECT * FROM users WHERE id = ? AND type = 'artist'").get(artistId);
    if (!artist) return res.status(404).json({ error: "Artist not found" });

    if (artist.label_id) {
      const existingLabel = db.prepare("SELECT name FROM labels WHERE id=?").get(artist.label_id);
      if (artist.label_id === label.id) return res.status(409).json({ error: "Artist is already in this label" });
      return res.status(409).json({ error: `Artist is already signed to ${existingLabel?.name || "another label"}` });
    }

    db.prepare("UPDATE users SET label_id = ? WHERE id = ?").run(label.id, artistId);
    // Update all artist's songs to this label
    db.prepare("UPDATE songs SET label_id = ? WHERE artist_id = ? AND label_id IS NULL").run(label.id, artistId);

    // Notify artist
    db.prepare("INSERT INTO notifications (id, user_id, text, type) VALUES (?, ?, ?, ?)").run(
      uuidv4(), artistId, `🎉 You've been signed to ${label.name}! Your music will now get priority placement.`, "label"
    );

    res.json({ message: `${artist.name} added to ${label.name}` });
  } catch (err) { next(err); }
});

// ─── REMOVE ARTIST FROM LABEL ──────────────────────────────────────────────────
router.delete("/:id/artists/:artistId", requireAuth, (req, res, next) => {
  try {
    const label = db.prepare("SELECT * FROM labels WHERE id = ?").get(req.params.id);
    if (!label || label.user_id !== req.user.id) return res.status(403).json({ error: "Forbidden" });

    db.prepare("UPDATE users SET label_id = NULL WHERE id = ? AND label_id = ?").run(req.params.artistId, label.id);
    db.prepare("UPDATE songs SET label_id = NULL WHERE artist_id = ? AND label_id = ?").run(req.params.artistId, label.id);

    db.prepare("INSERT INTO notifications (id, user_id, text, type) VALUES (?, ?, ?, ?)").run(
      uuidv4(), req.params.artistId, `You have been removed from ${label.name}.`, "label"
    );

    res.json({ message: "Artist removed from label" });
  } catch (err) { next(err); }
});

module.exports = router;
