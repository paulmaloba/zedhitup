// api.js — Centralised API client for ZedHitUp

const BASE = import.meta.env.VITE_API_URL || "/api";

// Derive the uploads base from the API URL
// e.g. https://xxx.railway.app/api  →  https://xxx.railway.app
const UPLOADS_BASE = BASE.replace(/\/api$/, "");

export function mediaUrl(path) {
  if (!path) return null;
  if (path.startsWith("http")) return path;          // already absolute
  return `${UPLOADS_BASE}${path}`;                   // prepend Railway origin
}

function getToken() {
  return localStorage.getItem("zhtoken");
}

function setToken(t) {
  if (t) localStorage.setItem("zhtoken", t);
  else localStorage.removeItem("zhtoken");
}

async function request(method, path, body = null, isFormData = false) {
  const headers = {};
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (body && !isFormData) headers["Content-Type"] = "application/json";

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? (isFormData ? body : JSON.stringify(body)) : null,
  });

  let data;
  try { data = await res.json(); } catch { data = {}; }

  if (!res.ok) throw Object.assign(new Error(data.error || "Request failed"), { status: res.status, data });
  return data;
}

const get = (path) => request("GET", path);
const post = (path, body) => request("POST", path, body);
const put = (path, body) => request("PUT", path, body);
const del = (path) => request("DELETE", path);
const postForm = (path, form) => request("POST", path, form, true);
const putForm = (path, form) => request("PUT", path, form, true);

// ─── AUTH ──────────────────────────────────────────────────────────────────────
export const auth = {
  async login(email, password) {
    const data = await post("/auth/login", { email, password });
    setToken(data.token);
    return data.user;
  },
  async register(form) {
    const data = await post("/auth/register", form);
    if (data.token) setToken(data.token);
    return data;
  },
  async me() {
    const data = await get("/auth/me");
    return data.user;
  },
  logout() { setToken(null); },
  hasToken: () => !!getToken(),
};

// ─── SONGS ─────────────────────────────────────────────────────────────────────
export const songs = {
  list: (params = {}) => get(`/songs?${new URLSearchParams(params)}`),
  get: (id) => get(`/songs/${id}`),
  upload(formData) { return postForm("/songs", formData); },
  like: (id) => post(`/songs/${id}/like`),
  // Streams the file with embedded artwork + correct filename via GET
  async downloadFile(id) {
    const token = getToken();
    const res = await fetch(`${BASE}/songs/${id}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Download failed");
    }
    // Extract filename from Content-Disposition header
    const cd = res.headers.get("Content-Disposition") || "";
    const match = cd.match(/filename="([^"]+)"/);
    const filename = match ? match[1] : "song.mp3";
    const blob = await res.blob();
    return { blob, filename };
  },
  // Legacy – just records download server-side (no file stream)
  download: (id) => post(`/songs/${id}/download`),
  delete: (id) => del(`/songs/${id}`),
};

// ─── USERS ─────────────────────────────────────────────────────────────────────
export const users = {
  list: (params = {}) => get(`/users?${new URLSearchParams(params)}`),
  get: (id) => get(`/users/${id}`),
  update(id, formData) { return putForm(`/users/${id}`, formData); },
  follow: (id) => post(`/users/${id}/follow`),
  followers: (id) => get(`/users/${id}/followers`),
  following: (id) => get(`/users/${id}/following`),
};

// ─── POSTS ─────────────────────────────────────────────────────────────────────
export const posts = {
  list: (params = {}) => get(`/posts?${new URLSearchParams(params)}`),
  create(formData) { return postForm("/posts", formData); },
  like: (id) => post(`/posts/${id}/like`),
  delete: (id) => del(`/posts/${id}`),
};

// ─── LABELS ────────────────────────────────────────────────────────────────────
export const labels = {
  get: (id) => get(`/labels/${id}`),
  addArtist: (labelId, artistId) => post(`/labels/${labelId}/artists`, { artistId }),
  removeArtist: (labelId, artistId) => del(`/labels/${labelId}/artists/${artistId}`),
};

// ─── NOTIFICATIONS ─────────────────────────────────────────────────────────────
export const notifications = {
  list: () => get("/notifications"),
  markAllRead: () => put("/notifications/read"),
};

// ─── PLAYLISTS ─────────────────────────────────────────────────────────────────
export const playlists = {
  list: (params = {}) => get(`/playlists?${new URLSearchParams(params)}`),
  get: (id) => get(`/playlists/${id}`),
  create: (name) => post("/playlists", { name }),
  addSong: (id, songId) => post(`/playlists/${id}/songs`, { songId }),
  removeSong: (id, songId) => del(`/playlists/${id}/songs/${songId}`),
  delete: (id) => del(`/playlists/${id}`),
};

// ─── UTILS ─────────────────────────────────────────────────────────────────────
export function whatsappShare(text, url) {
  const msg = encodeURIComponent(`${text}\n${url}`);
  window.open(`https://wa.me/?text=${msg}`, "_blank");
}

export function getArtworkUrl(path) {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return path;
}
