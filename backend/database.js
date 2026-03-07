// database.js — SQLite schema, migrations, and seed data
// Uses Node.js built-in node:sqlite (Node 22+) — no native compilation needed
const { DatabaseSync } = require("node:sqlite");
const path = require("path");
const fs = require("fs");
const bcrypt = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");
require("dotenv").config();

const DB_PATH = process.env.DB_PATH || "./data/zedhitup.db";
const DB_DIR = path.dirname(DB_PATH);

if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

// ── Thin wrapper so all route files use the same .prepare().get/run/all() API
// as before — zero changes needed in routes/
class DB {
  constructor(filePath) {
    this._db = new DatabaseSync(filePath);
    this._db.exec("PRAGMA journal_mode = WAL");
    this._db.exec("PRAGMA foreign_keys = ON");
  }

  exec(sql) {
    this._db.exec(sql);
    return this;
  }

  prepare(sql) {
    const stmt = this._db.prepare(sql);
    return {
      run:  (...args) => stmt.run(...this._flatten(args)),
      get:  (...args) => stmt.get(...this._flatten(args)) ?? null,
      all:  (...args) => stmt.all(...this._flatten(args)),
    };
  }

  // Flatten a single-array argument (routes sometimes do .run(...paramsArray))
  _flatten(args) {
    if (args.length === 1 && Array.isArray(args[0])) return args[0];
    return args;
  }
}

const db = new DB(DB_PATH);

// database.js — SQLite schema, migrations, and seed data
// Uses better-sqlite3 — works on Node 18, 20, 22
// const Database = require("better-sqlite3");
// const path = require("path");
// const fs = require("fs");
// const bcrypt = require("bcryptjs");
// const { v4: uuidv4 } = require("uuid");
// require("dotenv").config();

// const DB_PATH = process.env.DB_PATH || "./data/zedhitup.db";
// const DB_DIR = path.dirname(DB_PATH);

// if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

// class DB {
//   constructor(filePath) {
//     this._db = new Database(filePath);
//     this._db.pragma("journal_mode = WAL");
//     this._db.pragma("foreign_keys = ON");
//   }

//   exec(sql) {
//     this._db.exec(sql);
//     return this;
//   }

//   prepare(sql) {
//     const stmt = this._db.prepare(sql);
//     return {
//       run:  (...args) => stmt.run(...this._flatten(args)),
//       get:  (...args) => stmt.get(...this._flatten(args)) ?? null,
//       all:  (...args) => stmt.all(...this._flatten(args)),
//     };
//   }

//   _flatten(args) {
//     if (args.length === 1 && Array.isArray(args[0])) return args[0];
//     return args;
//   }
// }

// const db = new DB(DB_PATH);

// ─── SCHEMA ────────────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    email         TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    type          TEXT NOT NULL CHECK(type IN ('listener','artist','label')),
    bio           TEXT DEFAULT '',
    genre         TEXT DEFAULT '',
    profile_color TEXT DEFAULT '#C8A84B',
    joined_at     TEXT NOT NULL DEFAULT (datetime('now')),
    last_activity TEXT NOT NULL DEFAULT (datetime('now')),
    label_id      TEXT REFERENCES labels(id) ON DELETE SET NULL,
    approved      INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS labels (
    id         TEXT PRIMARY KEY,
    name       TEXT NOT NULL,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS follows (
    follower_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    following_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (follower_id, following_id)
  );

  CREATE TABLE IF NOT EXISTS songs (
    id           TEXT PRIMARY KEY,
    title        TEXT NOT NULL,
    artist_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    genre        TEXT NOT NULL DEFAULT 'Afrobeats',
    downloads    INTEGER NOT NULL DEFAULT 0,
    upload_date  TEXT NOT NULL DEFAULT (datetime('now')),
    duration     TEXT DEFAULT '0:00',
    artwork_path TEXT,
    audio_path   TEXT,
    trending     INTEGER NOT NULL DEFAULT 0,
    label_id     TEXT REFERENCES labels(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS song_likes (
    song_id    TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (song_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS posts (
    id          TEXT PRIMARY KEY,
    author_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type        TEXT NOT NULL DEFAULT 'announcement',
    content     TEXT NOT NULL,
    media_path  TEXT,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS post_likes (
    post_id    TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (post_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS playlists (
    id         TEXT PRIMARY KEY,
    name       TEXT NOT NULL,
    label_id   TEXT NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS playlist_songs (
    playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    song_id     TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
    position    INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (playlist_id, song_id)
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text       TEXT NOT NULL,
    type       TEXT NOT NULL DEFAULT 'info',
    read       INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_songs_artist    ON songs(artist_id);
  CREATE INDEX IF NOT EXISTS idx_songs_trending  ON songs(trending DESC, downloads DESC);
  CREATE INDEX IF NOT EXISTS idx_posts_author    ON posts(author_id);
  CREATE INDEX IF NOT EXISTS idx_notifs_user     ON notifications(user_id, read);
  CREATE INDEX IF NOT EXISTS idx_follows_follower ON follows(follower_id);
  CREATE INDEX IF NOT EXISTS idx_follows_following ON follows(following_id);
`);

// ─── MIGRATIONS (safe on existing DBs) ───────────────────────────────────────
try { db.exec("ALTER TABLE users ADD COLUMN profile_pic TEXT"); } catch (_) {}

// ─── SEED ──────────────────────────────────────────────────────────────────────
// function seed() {
//   const count = db.prepare("SELECT COUNT(*) as c FROM users").get().c;
//   if (count > 0) return; // already seeded

//   console.log("🌱 Seeding database...");

//   const hash = (p) => bcrypt.hashSync(p, 10);
//   const now = new Date().toISOString();
//   const daysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString();

//   // Users
//   const users = [
//     { id: "u1", name: "Yo Maps", email: "yomaps@zed.com", password_hash: hash("demo"), type: "artist", bio: "Award-winning Zambian R&B artist", genre: "R&B", profile_color: "#7CA0FF", last_activity: now, approved: 1 },
//     { id: "u2", name: "Slapdee", email: "slapdee@zed.com", password_hash: hash("demo"), type: "artist", bio: "Zambian Hip-Hop legend", genre: "Hip-Hop", profile_color: "#FF9060", last_activity: daysAgo(35), approved: 1 },
//     { id: "u3", name: "Cactus Records", email: "cactus@zed.com", password_hash: hash("demo"), type: "label", bio: "Zambia's premier record label", genre: "", profile_color: "#C8A84B", last_activity: now, approved: 1 },
//     { id: "u4", name: "Mwenya K", email: "mwenya@zed.com", password_hash: hash("demo"), type: "listener", bio: "", genre: "", profile_color: "#4CAF80", last_activity: now, approved: 1 },
//     { id: "u5", name: "Tasila M", email: "tasila@zed.com", password_hash: hash("demo"), type: "listener", bio: "", genre: "", profile_color: "#E060C0", last_activity: now, approved: 1 },
//   ];

//   const insertUser = db.prepare(`INSERT OR IGNORE INTO users (id,name,email,password_hash,type,bio,genre,profile_color,last_activity,approved) VALUES (?,?,?,?,?,?,?,?,?,?)`);
//   users.forEach(u => insertUser.run(u.id, u.name, u.email, u.password_hash, u.type, u.bio, u.genre, u.profile_color, u.last_activity, u.approved));

//   // Label
//   db.prepare(`INSERT OR IGNORE INTO labels (id,name,user_id) VALUES (?,?,?)`).run("l1", "Cactus Records", "u3");
//   db.prepare(`UPDATE users SET label_id=? WHERE id=?`).run("l1", "u1");

//   // Songs
//   const songs = [
//     { id: "s1", title: "Lonely", artist_id: "u1", genre: "R&B", downloads: 15420, upload_date: daysAgo(5), duration: "3:45", trending: 1, label_id: "l1" },
//     { id: "s2", title: "Finally", artist_id: "u1", genre: "R&B", downloads: 9320, upload_date: daysAgo(15), duration: "4:10", trending: 0, label_id: "l1" },
//     { id: "s3", title: "Everything", artist_id: "u1", genre: "Afrobeats", downloads: 7200, upload_date: daysAgo(25), duration: "3:30", trending: 1, label_id: "l1" },
//     { id: "s4", title: "Fire", artist_id: "u2", genre: "Hip-Hop", downloads: 11000, upload_date: daysAgo(3), duration: "3:55", trending: 1, label_id: null },
//     { id: "s5", title: "The Revolution", artist_id: "u2", genre: "Hip-Hop", downloads: 6400, upload_date: daysAgo(20), duration: "4:20", trending: 0, label_id: null },
//   ];
//   const insS = db.prepare(`INSERT OR IGNORE INTO songs (id,title,artist_id,genre,downloads,upload_date,duration,trending,label_id) VALUES (?,?,?,?,?,?,?,?,?)`);
//   songs.forEach(s => insS.run(s.id, s.title, s.artist_id, s.genre, s.downloads, s.upload_date, s.duration, s.trending, s.label_id));

//   // Likes
//   [["s1","u4"],["s1","u5"],["s2","u4"],["s4","u4"],["s4","u5"]].forEach(([sid,uid]) =>
//     db.prepare(`INSERT OR IGNORE INTO song_likes (song_id,user_id) VALUES (?,?)`).run(sid, uid));

//   // Follows
//   [["u4","u1"],["u4","u2"],["u5","u1"]].forEach(([fr,fg]) =>
//     db.prepare(`INSERT OR IGNORE INTO follows (follower_id,following_id) VALUES (?,?)`).run(fr, fg));

//   // Posts
//   const posts = [
//     { id: "po1", author_id: "u1", type: "announcement", content: "🔥 New song dropping next Friday! Stay tuned for 'Golden Hour' — this one is going to be different. Pre-save link in bio!", created_at: new Date(Date.now()-2*3600000).toISOString() },
//     { id: "po2", author_id: "u3", type: "news", content: "We are thrilled to officially welcome Yo Maps to the Cactus Records family! 🎉 Together we'll create something legendary for Zambian music.", created_at: new Date(Date.now()-24*3600000).toISOString() },
//     { id: "po3", author_id: "u2", type: "announcement", content: "Working on something BIG in the studio right now. 2 weeks and it's dropping. Are you ready? 🎤🔥", created_at: new Date(Date.now()-3*86400000).toISOString() },
//     { id: "po4", author_id: "u3", type: "concert", content: "🎪 CONCERT ALERT! Cactus Records presents 'Sound of Zambia' Live Concert at Heroes Stadium, Lusaka — December 15, 2025. Tickets on sale NOW!", created_at: new Date(Date.now()-5*86400000).toISOString() },
//   ];
//   const insP = db.prepare(`INSERT OR IGNORE INTO posts (id,author_id,type,content,created_at) VALUES (?,?,?,?,?)`);
//   posts.forEach(p => insP.run(p.id, p.author_id, p.type, p.content, p.created_at));

//   [["po1","u4"],["po1","u5"],["po2","u4"],["po4","u4"],["po4","u5"]].forEach(([pid,uid]) =>
//     db.prepare(`INSERT OR IGNORE INTO post_likes (post_id,user_id) VALUES (?,?)`).run(pid, uid));

//   // Playlist
//   db.prepare(`INSERT OR IGNORE INTO playlists (id,name,label_id) VALUES (?,?,?)`).run("p1","Cactus Best Hits","l1");
//   [["p1","s1",1],["p1","s2",2],["p1","s4",3]].forEach(([pl,s,pos]) =>
//     db.prepare(`INSERT OR IGNORE INTO playlist_songs (playlist_id,song_id,position) VALUES (?,?,?)`).run(pl, s, pos));

//   // Notifications
//   const notifs = [
//     { id: uuidv4(), user_id: "u1", text: "Mwenya K downloaded your song 'Lonely'", type: "download", read: 0 },
//     { id: uuidv4(), user_id: "u1", text: "Cactus Records added you to their label!", type: "label", read: 0 },
//     { id: uuidv4(), user_id: "u1", text: "Tasila M started following you", type: "follow", read: 1 },
//     { id: uuidv4(), user_id: "u2", text: "Mwenya K downloaded your song 'Fire'", type: "download", read: 0 },
//     { id: uuidv4(), user_id: "u2", text: "⚠️ Reminder: Upload content to keep your account active.", type: "warning", read: 0 },
//     { id: uuidv4(), user_id: "u3", text: "Your Label account has been approved!", type: "approval", read: 1 },
//     { id: uuidv4(), user_id: "u4", text: "Yo Maps just uploaded a new song: 'Everything'", type: "upload", read: 0 },
//     { id: uuidv4(), user_id: "u5", text: "Yo Maps just uploaded: 'Everything'", type: "upload", read: 0 },
//   ];
//   const insN = db.prepare(`INSERT OR IGNORE INTO notifications (id,user_id,text,type,read) VALUES (?,?,?,?,?)`);
//   notifs.forEach(n => insN.run(n.id, n.user_id, n.text, n.type, n.read));

//   console.log("✅ Seed complete");
// }

// seed();

module.exports = db;

// Run seed directly: node database.js
if (require.main === module) {
  console.log("Database initialized at:", DB_PATH);
  process.exit(0);
}
