// middleware/upload.js
const multer = require("multer");
const path = require("path");
const { v4: uuidv4 } = require("uuid");

const UPLOADS_DIR = process.env.UPLOADS_DIR || "./uploads";
const MAX_AUDIO_MB = parseInt(process.env.MAX_AUDIO_MB || "80");
const MAX_IMAGE_MB = parseInt(process.env.MAX_IMAGE_MB || "5");

const audioExts = [".mp3", ".wav", ".flac", ".aac", ".ogg", ".m4a"];
const imageExts = [".jpg", ".jpeg", ".png", ".webp"];

function makeStorage(subdir) {
  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(UPLOADS_DIR, subdir)),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${uuidv4()}${ext}`);
    },
  });
}

function audioFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (audioExts.includes(ext) || file.mimetype.startsWith("audio/")) return cb(null, true);
  cb(new Error("Only audio files are allowed (MP3, WAV, FLAC, AAC, OGG, M4A)"));
}

function imageFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (imageExts.includes(ext) || file.mimetype.startsWith("image/")) return cb(null, true);
  cb(new Error("Only image files are allowed (JPG, PNG, WebP)"));
}

function anyMediaFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  if ([...audioExts, ...imageExts].includes(ext) || file.mimetype.startsWith("audio/") || file.mimetype.startsWith("image/")) {
    return cb(null, true);
  }
  cb(new Error("Only audio or image files are allowed"));
}

const uploadAudio = multer({
  storage: makeStorage("audio"),
  limits: { fileSize: MAX_AUDIO_MB * 1024 * 1024 },
  fileFilter: audioFilter,
});

const uploadArtwork = multer({
  storage: makeStorage("artwork"),
  limits: { fileSize: MAX_IMAGE_MB * 1024 * 1024 },
  fileFilter: imageFilter,
});

const uploadPostMedia = multer({
  storage: makeStorage("posts"),
  limits: { fileSize: MAX_IMAGE_MB * 1024 * 1024 },
  fileFilter: anyMediaFilter,
});

const uploadProfilePic = multer({
  storage: makeStorage("artwork"),
  limits: { fileSize: MAX_IMAGE_MB * 1024 * 1024 },
  fileFilter: imageFilter,
});

// Song upload: audio (required) + artwork (optional)
const uploadSong = multer({
  storage: makeStorage("audio"),
  limits: { fileSize: MAX_AUDIO_MB * 1024 * 1024 },
}).fields([
  { name: "audio", maxCount: 1 },
]);

module.exports = { uploadAudio, uploadArtwork, uploadPostMedia, uploadProfilePic, uploadSong };
