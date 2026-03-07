// server.js — ZedHitUp API Server
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");
const fs = require("fs");

// Initialize DB (runs schema + seed)
require("./database");

const app = express();
const PORT = process.env.PORT || 4000;

// ─── UPLOAD DIRS ────────────────────────────────────────────────────────────────
const UPLOADS_DIR = process.env.UPLOADS_DIR || "./uploads";
["audio", "artwork", "posts"].forEach(d => {
  const p = path.join(UPLOADS_DIR, d);
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
});

// ─── MIDDLEWARE ─────────────────────────────────────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));


const allowedOrigins = (process.env.CORS_ORIGINS || "http://localhost:5173").split(",").map(o => o.trim());
app.use(cors({
  origin: (origin, cb) => {
    // Allow all origins if wildcard is set (e.g. during client testing)
    if (allowedOrigins.includes("*")) return cb(null, true);
    // Allow requests with no origin (mobile apps, curl, same-origin)
    if (!origin) return cb(null, true);
    if (allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error("Not allowed by CORS"));
  },
  credentials: true,
}));

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files
app.use("/uploads", express.static(path.resolve(UPLOADS_DIR)));

// ─── RATE LIMITING ──────────────────────────────────────────────────────────────
const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 500, standardHeaders: true, legacyHeaders: false });
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { error: "Too many attempts. Try again later." } });

app.use("/api", apiLimiter);
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);

// ─── ROUTES ─────────────────────────────────────────────────────────────────────
app.use("/api/auth",          require("./routes/auth"));
app.use("/api/users",         require("./routes/users"));
app.use("/api/songs",         require("./routes/songs"));
app.use("/api/posts",         require("./routes/posts"));
app.use("/api/labels",        require("./routes/labels"));
app.use("/api/notifications", require("./routes/notifications"));
app.use("/api/playlists",     require("./routes/playlists"));

// ─── HEALTH ─────────────────────────────────────────────────────────────────────
app.get("/api/health", (_, res) => res.json({ status: "ok", time: new Date().toISOString() }));

// ─── ERROR HANDLER ──────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] ERROR ${req.method} ${req.path}:`, err.message);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({ error: err.message || "Internal server error" });
});

// ─── START ──────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🎵 ZedHitUp API running on http://localhost:${PORT}`);
  console.log(`   ENV: ${process.env.NODE_ENV || "development"}`);
  // Start cron jobs after server is up
  require("./utils/cron");
});

module.exports = app;
