// routes/songs.js
const router = require("express").Router();
const path   = require("path");
const fs     = require("fs");
const multer = require("multer");
const NodeID3 = require("node-id3");
const { v4: uuidv4 } = require("uuid");
const db     = require("../database");
const { requireAuth, optionalAuth } = require("../middleware/auth");

// Default artwork — used when a song has no cover art
const DEFAULT_ARTWORK = path.resolve(__dirname, "../assets/default-artwork.png");

const UPLOADS_DIR  = process.env.UPLOADS_DIR  || "./uploads";
const MAX_AUDIO_MB = parseInt(process.env.MAX_AUDIO_MB || "80");

// ─── MULTER ─────────────────────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = file.fieldname === "artwork"
      ? path.join(UPLOADS_DIR, "artwork")
      : path.join(UPLOADS_DIR, "audio");
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_AUDIO_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const audioExts = [".mp3",".wav",".flac",".aac",".ogg",".m4a"];
    const imageExts = [".jpg",".jpeg",".png",".webp"];
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.fieldname === "audio"   && (audioExts.includes(ext) || file.mimetype.startsWith("audio/")))  return cb(null, true);
    if (file.fieldname === "artwork" && (imageExts.includes(ext) || file.mimetype.startsWith("image/")))  return cb(null, true);
    cb(new Error(`Invalid file type for field: ${file.fieldname}`));
  },
}).fields([{ name: "audio", maxCount: 1 }, { name: "artwork", maxCount: 1 }]);

// ─── FORMAT HELPER ──────────────────────────────────────────────────────────────
function formatSong(s) {
  return {
    id:          s.id,
    title:       s.title,
    artistId:    s.artist_id,
    artistName:  s.artist_name,
    artistColor: s.artist_color,
    genre:       s.genre,
    downloads:   s.downloads,
    duration:    s.duration,
    artworkPath: s.artwork_path,
    audioPath:   s.audio_path,
    trending:    !!s.trending,
    labelId:     s.label_id,
    uploadDate:  s.upload_date,
    likeCount:   s.like_count  || 0,
    liked:       !!s.liked,
  };
}

function songWithCounts(id, userId) {
  return db.prepare(`
    SELECT s.*, u.name as artist_name, u.profile_color as artist_color,
           COUNT(DISTINCT sl.user_id) as like_count,
           ${userId ? `MAX(CASE WHEN sl.user_id='${userId}' THEN 1 ELSE 0 END)` : "0"} as liked
    FROM songs s
    JOIN users u ON s.artist_id = u.id
    LEFT JOIN song_likes sl ON s.id = sl.song_id
    WHERE s.id = ?
    GROUP BY s.id
  `).get(id);
}

// ─── SANITIZE filename ──────────────────────────────────────────────────────────
function safeFilename(str) {
  return str.replace(/[/\\?%*:|"<>]/g, "").replace(/\s+/g, " ").trim();
}

// ─── LIST / SEARCH ─────────────────────────────────────────────────────────────
router.get("/", optionalAuth, (req, res) => {
  const { genre, trending, artistId, search, limit = 40, offset = 0, sort = "recent" } = req.query;
  const uid = req.user?.id;

  let q = `
    SELECT s.*, u.name as artist_name, u.profile_color as artist_color,
           COUNT(DISTINCT sl.user_id) as like_count,
           ${uid ? `MAX(CASE WHEN sl.user_id='${uid}' THEN 1 ELSE 0 END)` : "0"} as liked
    FROM songs s
    JOIN users u ON s.artist_id = u.id
    LEFT JOIN song_likes sl ON s.id = sl.song_id
    WHERE 1=1
  `;
  const params = [];
  if (genre)            { q += " AND s.genre = ?";                          params.push(genre); }
  if (trending==="true"){ q += " AND s.trending = 1"; }
  if (artistId)         { q += " AND s.artist_id = ?";                      params.push(artistId); }
  if (search)           { q += " AND (s.title LIKE ? OR u.name LIKE ?)";    params.push(`%${search}%`, `%${search}%`); }
  q += " GROUP BY s.id";
  q += sort === "trending" ? " ORDER BY s.trending DESC, s.downloads DESC" : " ORDER BY s.upload_date DESC";
  q += " LIMIT ? OFFSET ?";
  params.push(parseInt(limit), parseInt(offset));

  const songs = db.prepare(q).all(...params);
  res.json({ songs: songs.map(formatSong) });
});

// ─── GET ONE ────────────────────────────────────────────────────────────────────
router.get("/:id", optionalAuth, (req, res) => {
  const song = songWithCounts(req.params.id, req.user?.id);
  if (!song) return res.status(404).json({ error: "Song not found" });
  res.json(formatSong(song));
});

// ─── UPLOAD ────────────────────────────────────────────────────────────────────
router.post("/", requireAuth, (req, res, next) => {
  if (!["artist","label"].includes(req.user.type)) {
    return res.status(403).json({ error: "Only artists and labels can upload songs" });
  }
  upload(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    try {
      const { title, genre = "Afrobeats", duration = "0:00" } = req.body;
      if (!title?.trim()) return res.status(400).json({ error: "Song title is required" });

      const audioFile   = req.files?.audio?.[0];
      const artworkFile = req.files?.artwork?.[0];
      const id          = uuidv4();
      const audioPath   = audioFile   ? `/uploads/audio/${audioFile.filename}`     : null;
      const artworkPath = artworkFile ? `/uploads/artwork/${artworkFile.filename}`  : null;

      const label = req.user.label_id
        ? db.prepare("SELECT id FROM labels WHERE id=?").get(req.user.label_id)
        : null;

      db.prepare(`
        INSERT INTO songs (id, title, artist_id, genre, duration, audio_path, artwork_path, label_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, title.trim(), req.user.id, genre, duration, audioPath, artworkPath, label?.id || null);

      db.prepare("UPDATE users SET last_activity = datetime('now') WHERE id = ?").run(req.user.id);

      // Notify followers
      const followers = db.prepare("SELECT follower_id FROM follows WHERE following_id = ?").all(req.user.id);
      const insN = db.prepare("INSERT INTO notifications (id, user_id, text, type) VALUES (?, ?, ?, ?)");
      followers.forEach(f => insN.run(uuidv4(), f.follower_id, `${req.user.name} just uploaded: "${title.trim()}"`, "upload"));

      const song = songWithCounts(id, req.user.id);
      res.status(201).json(formatSong(song));
    } catch (err) { next(err); }
  });
});

// ─── DOWNLOAD (streams file with embedded artwork + correct filename) ────────────
router.get("/:id/download", requireAuth, async (req, res, next) => {
  try {
    const song = db.prepare(`
      SELECT s.*, u.name as artist_name FROM songs s
      JOIN users u ON s.artist_id = u.id WHERE s.id = ?
    `).get(req.params.id);

    if (!song) return res.status(404).json({ error: "Song not found" });

    // Record download + notify artist
    db.prepare("UPDATE songs SET downloads = downloads + 1 WHERE id = ?").run(song.id);
    if (song.artist_id !== req.user.id) {
      db.prepare("INSERT INTO notifications (id, user_id, text, type) VALUES (?, ?, ?, ?)").run(
        uuidv4(), song.artist_id,
        `${req.user.name} downloaded your song "${song.title}"`, "download"
      );
    }

    if (!song.audio_path) {
      return res.status(404).json({ error: "Audio file not yet uploaded for this song" });
    }

    const audioAbsPath = path.resolve(UPLOADS_DIR, song.audio_path.replace("/uploads/", ""));
    if (!fs.existsSync(audioAbsPath)) {
      return res.status(404).json({ error: "Audio file not found on server" });
    }

    // ── Build a clean "Artist - Title.ext" filename ─────────────────────────────
    const ext        = path.extname(audioAbsPath).toLowerCase(); // e.g. ".mp3"
    const cleanName  = safeFilename(`${song.artist_name} - ${song.title}${ext}`);

    // ── For MP3: embed artwork + metadata using node-id3 ────────────────────────
    const isMp3 = ext === ".mp3";
    if (isMp3) {
      try {
        const tags = {
          title:       song.title,
          artist:      song.artist_name,
          album:       song.artist_name,
          year:        new Date(song.upload_date).getFullYear().toString(),
          comment:     { language: "eng", text: "Downloaded from ZedHitUp · zedhitup.zm" },
          encodedBy:   "ZedHitUp",
        };

        // Embed artwork — use song's own artwork, or fall back to ZedHitUp default
        let artAbsPath = null;
        if (song.artwork_path) {
          const candidate = path.resolve(UPLOADS_DIR, song.artwork_path.replace("/uploads/", ""));
          if (fs.existsSync(candidate)) artAbsPath = candidate;
        }
        if (!artAbsPath && fs.existsSync(DEFAULT_ARTWORK)) {
          artAbsPath = DEFAULT_ARTWORK;
        }

        if (artAbsPath) {
          const artBuf = fs.readFileSync(artAbsPath);
          const artExt = path.extname(artAbsPath).toLowerCase();
          const mime   = artExt === ".png" ? "image/png" : "image/jpeg";
          tags.image = {
            mime,
            type:        { id: 3, name: "front cover" },
            description: "Cover",
            imageBuffer: artBuf,
          };
        }

        // Write tags to a buffer (node-id3 returns Buffer for write)
        const originalBuf  = fs.readFileSync(audioAbsPath);
        const taggedBuffer = NodeID3.write(tags, originalBuf);

        res.setHeader("Content-Type", "audio/mpeg");
        res.setHeader("Content-Disposition", `attachment; filename="${cleanName}"`);
        res.setHeader("Content-Length", taggedBuffer.length);
        return res.end(taggedBuffer);
      } catch (id3Err) {
        // If ID3 tagging fails for any reason, fall through to plain stream
        console.warn("[ID3] Tagging failed, serving plain file:", id3Err.message);
      }
    }

    // ── For non-MP3 or fallback: stream file as-is with correct filename ─────────
    const stat = fs.statSync(audioAbsPath);
    const mimeMap = { ".mp3":"audio/mpeg", ".wav":"audio/wav", ".flac":"audio/flac", ".aac":"audio/aac", ".ogg":"audio/ogg", ".m4a":"audio/mp4" };
    res.setHeader("Content-Type",        mimeMap[ext] || "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${cleanName}"`);
    res.setHeader("Content-Length",      stat.size);
    fs.createReadStream(audioAbsPath).pipe(res);
  } catch (err) { next(err); }
});

// Keep POST for backwards-compat (just records download, no file stream)
router.post("/:id/download", requireAuth, (req, res, next) => {
  try {
    const song = db.prepare("SELECT * FROM songs WHERE id=?").get(req.params.id);
    if (!song) return res.status(404).json({ error: "Song not found" });
    db.prepare("UPDATE songs SET downloads = downloads + 1 WHERE id=?").run(song.id);
    if (song.artist_id !== req.user.id) {
      db.prepare("INSERT INTO notifications (id, user_id, text, type) VALUES (?, ?, ?, ?)").run(
        uuidv4(), song.artist_id,
        `${req.user.name} downloaded your song "${song.title}"`, "download"
      );
    }
    res.json({ downloadUrl: song.audio_path, song: { ...song, downloads: song.downloads + 1 } });
  } catch (err) { next(err); }
});

// ─── LIKE ──────────────────────────────────────────────────────────────────────
router.post("/:id/like", requireAuth, (req, res, next) => {
  try {
    const existing = db.prepare("SELECT 1 FROM song_likes WHERE song_id=? AND user_id=?").get(req.params.id, req.user.id);
    if (existing) {
      db.prepare("DELETE FROM song_likes WHERE song_id=? AND user_id=?").run(req.params.id, req.user.id);
      res.json({ liked: false });
    } else {
      db.prepare("INSERT INTO song_likes (song_id, user_id) VALUES (?,?)").run(req.params.id, req.user.id);
      res.json({ liked: true });
    }
  } catch (err) { next(err); }
});

// ─── DELETE ────────────────────────────────────────────────────────────────────
router.delete("/:id", requireAuth, (req, res, next) => {
  try {
    const song = db.prepare("SELECT * FROM songs WHERE id=?").get(req.params.id);
    if (!song) return res.status(404).json({ error: "Song not found" });
    if (song.artist_id !== req.user.id) return res.status(403).json({ error: "You can only delete your own songs" });
    [song.audio_path, song.artwork_path].forEach(p => {
      if (p) {
        const full = path.resolve(UPLOADS_DIR, p.replace("/uploads/",""));
        if (fs.existsSync(full)) fs.unlinkSync(full);
      }
    });
    db.prepare("DELETE FROM songs WHERE id=?").run(song.id);
    res.json({ message: "Song deleted" });
  } catch (err) { next(err); }
});

module.exports = router;
