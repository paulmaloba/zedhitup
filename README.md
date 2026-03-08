# 🎵 ZedHitUp — Zambia's Music Platform
https://zedhitup.netlify.app

> Upload, discover, and download the best Zambian upcoming music. Built for rising artists, and record labels. Making Music Distribution EASY

---

##  Quick Start (Testing)

### Prerequisites
- **Node.js 18+** — [nodejs.org](https://nodejs.org)
- **npm** (comes with Node)

---

### 1. Clone / Extract the Project

```bash
cd zedhitup
```

---

### 2. Set Up the Backend

```bash
cd backend

# Install dependencies
npm install

# Create your .env file
cp .env.example .env
```

Edit `.env` — at minimum set:
```env
JWT_SECRET=any-long-random-string-at-least-64-characters-change-this
PORT=4000
```

For email (optional for testing — label approvals and reminders):
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-gmail@gmail.com
SMTP_PASS=your-gmail-app-password   # Create at myaccount.google.com/apppasswords
ADMIN_EMAIL=your-admin@email.com
```

Start the backend:
```bash
npm run dev        # Development (auto-restart on changes)
# OR
npm start          # Production
```

✅ Backend running at **http://localhost:4000**  
✅ Database auto-created at `./data/zedhitup.db`  
✅ Demo data auto-seeded  

---

### 3. Set Up the Frontend

```bash
cd ../frontend

# Install dependencies
npm install

# Start dev server
npm run dev
```

✅ Frontend running at **http://localhost:5173**

---

### 4. Open & Test

Visit **http://localhost:5173** and sign in with any demo account:

| Email | Password | Type |
|-------|----------|------|
| yomaps@zed.com | demo | Artist |
| slapdee@zed.com | demo | Artist |
| cactus@zed.com | demo | Label |
| mwenya@zed.com | demo | Listener |
| tasila@zed.com | demo | Listener |

---

## 🏭 Production Deployment (Docker)

### Option A: Docker Compose (Recommended)

```bash
# 1. Configure backend env
cp backend/.env.example backend/.env
# Edit backend/.env with your production values

# 2. Build and launch
docker compose up -d --build

# 3. View logs
docker compose logs -f
```

Site will be live at **http://your-server-ip**

---

### Option B: Manual VPS Deployment (Ubuntu/Debian)

```bash
# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 (process manager)
sudo npm install -g pm2

# Backend
cd /var/www/zedhitup/backend
npm install --omit=dev
cp .env.example .env   # Edit this!
pm2 start server.js --name zedhitup-api
pm2 save

# Frontend (build)
cd /var/www/zedhitup/frontend
npm install
VITE_API_URL=/api npm run build

# Serve with Nginx (copy the dist/ folder)
sudo cp -r dist/* /var/www/html/
sudo cp ../nginx.conf /etc/nginx/sites-available/zedhitup
sudo ln -s /etc/nginx/sites-available/zedhitup /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

---

## 🔒 SSL Certificate (Let's Encrypt)

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d zedhitup.zm -d www.zedhitup.zm
```

---

## 📁 Project Structure

```
zedhitup/
├── backend/
│   ├── server.js          ← Express app entry
│   ├── database.js        ← SQLite schema + seed data
│   ├── .env.example       ← Config template
│   ├── routes/
│   │   ├── auth.js        ← Register, login, approve-label
│   │   ├── songs.js       ← Upload, download, like, search
│   │   ├── users.js       ← Profile, follow, update
│   │   ├── posts.js       ← Artist/label posts + likes
│   │   ├── labels.js      ← Label management, add artist
│   │   ├── notifications.js
│   │   └── playlists.js
│   ├── middleware/
│   │   ├── auth.js        ← JWT verification
│   │   └── upload.js      ← Multer file upload config
│   └── utils/
│       ├── email.js       ← Nodemailer email templates
│       └── cron.js        ← Inactivity reminders, trending calc
│
├── frontend/
│   ├── src/
│   │   ├── main.jsx       ← React entry point
│   │   ├── api.js         ← All API calls (auth, songs, posts...)
│   │   └── App.jsx        ← Full UI (all views + components)
│   ├── index.html
│   └── vite.config.js     ← API proxy in dev mode
│
├── docker-compose.yml
├── nginx.conf
└── README.md
```

---

## 🔌 API Reference

### Auth
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | — | Register (listener/artist/label) |
| POST | `/api/auth/login` | — | Login → JWT token |
| GET | `/api/auth/me` | ✅ | Get current user |
| POST | `/api/auth/approve-label/:id` | Admin | Approve label account |

### Songs
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/songs` | Optional | List/search songs |
| POST | `/api/songs` | Artist/Label | Upload song (multipart) |
| GET | `/api/songs/:id` | Optional | Get song details |
| POST | `/api/songs/:id/download` | ✅ | Record download + get URL |
| POST | `/api/songs/:id/like` | ✅ | Toggle like |
| DELETE | `/api/songs/:id` | Owner | Delete song |

### Users
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/users` | Optional | List users (by type) |
| GET | `/api/users/:id` | Optional | Get user profile |
| PUT | `/api/users/:id` | Owner | Update profile |
| POST | `/api/users/:id/follow` | ✅ | Follow/unfollow |

### Posts
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/posts` | Feed posts |
| POST | `/api/posts` | Create post (artist/label) |
| POST | `/api/posts/:id/like` | Toggle like |

### Labels
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/labels/:id` | Label details + artists |
| POST | `/api/labels/:id/artists` | Add artist to label |
| DELETE | `/api/labels/:id/artists/:artistId` | Remove artist |

### Notifications
| GET/PUT | `/api/notifications` | List / mark all read |

### Playlists
| CRUD on `/api/playlists` | Label-only playlist management |

---

##  Features Checklist

- [x] **3 account types** — Listener, Artist, Label
- [x] **Label approval via email** — admin must approve Label registrations
- [x] **Song upload** — audio file + optional cover art
- [x] **ZedHitUp logo artwork** — default when no cover art provided
- [x] **Downloads** — track per-song download counts + notify artist
- [x] **Likes** — songs and posts
- [x] **Home feed** — trending, latest, artist/label posts
- [x] **Follow system** — follow artists, get notified of uploads
- [x] **Artist profile** — songs, download count, label badge, stats
- [x] **Label profile** — signed artists, songs, playlists
- [x] **Playlists** — Label-exclusive creation
- [x] **WhatsApp sharing** — songs, profiles, posts
- [x] **Inactivity reminder** — 30-day warning notification + email, cron-based
- [x] **Real-time notifications** — downloads, follows, label signing, uploads
- [x] **JWT auth** — persistent sessions, token-based
- [x] **Rate limiting** — prevents abuse
- [x] **Cron jobs** — auto-trending + inactivity checks

---

## 🔮 Future: Music Recommendation System

The architecture is ready for a recommendation engine. Hook into:

- `GET /api/songs?userId=X` — personalised feed (add collaborative filtering)
- Artist genre tags + user listen history
- Label-boosted songs (already flagged with `label_id`)
- Download and like signals already stored in DB

Plug in Python ML service or use SQLite queries to implement:
- User-based collaborative filtering
- Content-based (genre, artist similarity)
- Label-boosted surfacing for signed artists

---

## 🛠 Common Issues

**`better-sqlite3` build error on install:**
```bash
npm install --build-from-source
# OR install build tools first:
sudo apt install python3 make g++
```

**Uploads not appearing:**  
Check that `UPLOADS_DIR` in `.env` is writable and that Nginx `client_max_body_size 100M` is set.

**Email not sending:**  
For Gmail, enable 2FA then create an App Password at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).  
Use that App Password (not your Gmail password) as `SMTP_PASS`.

---

## 📄 License

© 2025 ZedHitUp. All rights reserved.
