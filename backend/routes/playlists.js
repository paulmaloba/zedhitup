// routes/playlists.js
const router = require("express").Router();
const { v4: uuidv4 } = require("uuid");
const db = require("../database");
const { requireAuth, optionalAuth } = require("../middleware/auth");

router.get("/", optionalAuth, (req, res) => {
  const { labelId } = req.query;
  let q = "SELECT * FROM playlists WHERE 1=1";
  const params = [];
  if (labelId) { q += " AND label_id = ?"; params.push(labelId); }
  const playlists = db.prepare(q).all(...params).map(enrichPlaylist);
  res.json(playlists);
});

router.post("/", requireAuth, (req, res, next) => {
  try {
    if (req.user.type !== "label") return res.status(403).json({ error: "Only label accounts can create playlists" });
    const label = db.prepare("SELECT id FROM labels WHERE user_id = ?").get(req.user.id);
    if (!label) return res.status(400).json({ error: "No label found for this account" });

    const { name } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: "Playlist name required" });

    const id = uuidv4();
    db.prepare("INSERT INTO playlists (id, name, label_id) VALUES (?, ?, ?)").run(id, name.trim(), label.id);
    db.prepare("UPDATE users SET last_activity = datetime('now') WHERE id = ?").run(req.user.id);

    res.status(201).json(enrichPlaylist(db.prepare("SELECT * FROM playlists WHERE id = ?").get(id)));
  } catch (err) { next(err); }
});

router.get("/:id", optionalAuth, (req, res) => {
  const pl = db.prepare("SELECT * FROM playlists WHERE id = ?").get(req.params.id);
  if (!pl) return res.status(404).json({ error: "Playlist not found" });
  res.json(enrichPlaylist(pl));
});

router.post("/:id/songs", requireAuth, (req, res, next) => {
  try {
    const pl = db.prepare("SELECT * FROM playlists WHERE id = ?").get(req.params.id);
    if (!pl) return res.status(404).json({ error: "Playlist not found" });
    const label = db.prepare("SELECT id FROM labels WHERE id = ? AND user_id = ?").get(pl.label_id, req.user.id);
    if (!label) return res.status(403).json({ error: "Forbidden" });

    const { songId } = req.body;
    const song = db.prepare("SELECT id FROM songs WHERE id = ?").get(songId);
    if (!song) return res.status(404).json({ error: "Song not found" });

    const pos = (db.prepare("SELECT MAX(position) as m FROM playlist_songs WHERE playlist_id = ?").get(pl.id)?.m || 0) + 1;
    db.prepare("INSERT OR IGNORE INTO playlist_songs (playlist_id, song_id, position) VALUES (?, ?, ?)").run(pl.id, songId, pos);

    res.json({ message: "Song added to playlist" });
  } catch (err) { next(err); }
});

router.delete("/:id/songs/:songId", requireAuth, (req, res, next) => {
  try {
    const pl = db.prepare("SELECT * FROM playlists WHERE id = ?").get(req.params.id);
    if (!pl) return res.status(404).json({ error: "Playlist not found" });
    const label = db.prepare("SELECT id FROM labels WHERE id = ? AND user_id = ?").get(pl.label_id, req.user.id);
    if (!label) return res.status(403).json({ error: "Forbidden" });
    db.prepare("DELETE FROM playlist_songs WHERE playlist_id = ? AND song_id = ?").run(pl.id, req.params.songId);
    res.json({ message: "Song removed" });
  } catch (err) { next(err); }
});

router.delete("/:id", requireAuth, (req, res, next) => {
  try {
    const pl = db.prepare("SELECT * FROM playlists WHERE id = ?").get(req.params.id);
    if (!pl) return res.status(404).json({ error: "Playlist not found" });
    const label = db.prepare("SELECT id FROM labels WHERE id = ? AND user_id = ?").get(pl.label_id, req.user.id);
    if (!label) return res.status(403).json({ error: "Forbidden" });
    db.prepare("DELETE FROM playlists WHERE id = ?").run(pl.id);
    res.json({ message: "Playlist deleted" });
  } catch (err) { next(err); }
});

function enrichPlaylist(pl) {
  const songs = db.prepare(`
    SELECT s.*, u.name as artist_name, ps.position
    FROM playlist_songs ps
    JOIN songs s ON s.id = ps.song_id
    JOIN users u ON u.id = s.artist_id
    WHERE ps.playlist_id = ?
    ORDER BY ps.position ASC
  `).all(pl.id);
  return { ...pl, songs, songCount: songs.length };
}

module.exports = router;
