import { useState, useEffect, useCallback, useRef } from "react";
import { auth, songs as songsApi, users as usersApi, posts as postsApi, labels as labelsApi, notifications as notifsApi, playlists as playlistsApi, whatsappShare, mediaUrl } from "./api.js";

/* ─── Fonts ─── */
const fl = document.createElement("link");
fl.href = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;600;700&family=Outfit:wght@300;400;500;600;700&display=swap";
fl.rel = "stylesheet"; document.head.appendChild(fl);

/* ─── CSS ─── */
const css = `
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
:root {
  --bg: #08080A; --surf: #111114; --card: #18181C; --card2: #202025; --border: #2A2A30;
  --gold: #C8A84B; --gold-light: #E8C56A; --gold-dim: rgba(200,168,75,0.15);
  --red: #E05555; --green: #4CAF80; --text: #F0EFE8; --muted: #7A7A85; --muted2: #4A4A55;
  --font-b: 'Cormorant Garamond', serif; --font-u: 'Outfit', sans-serif;
}
html,body,#root{height:100%;background:var(--bg);color:var(--text);font-family:var(--font-u);}
::-webkit-scrollbar{width:4px;height:4px}::-webkit-scrollbar-track{background:var(--surf)}::-webkit-scrollbar-thumb{background:var(--muted2);border-radius:2px}
.zhapp{display:flex;height:100vh;overflow:hidden}

/* ── Sidebar ── */
.sidebar{
  width:220px;min-width:220px;background:var(--surf);border-right:1px solid var(--border);
  display:flex;flex-direction:column;overflow-y:auto;overflow-x:hidden;
  transition:width .25s ease, min-width .25s ease;
  flex-shrink:0;position:relative;z-index:20;
}
.sidebar.collapsed{width:64px;min-width:64px;}

/* Mobile: sidebar becomes a fixed full-height drawer */
@media(max-width:768px){
  .sidebar{
    position:fixed;top:0;left:0;height:100vh;
    transform:translateX(-100%);transition:transform .25s ease;
    width:240px!important;min-width:240px!important;
    box-shadow:4px 0 24px rgba(0,0,0,.6);z-index:200;
  }
  .sidebar.mobile-open{transform:translateX(0);}
  .sidebar-backdrop{display:block;}
}
.sidebar-backdrop{
  display:none;position:fixed;inset:0;background:rgba(0,0,0,.6);
  z-index:199;backdrop-filter:blur(2px);animation:fadeIn .2s;
}

/* Logo area */
.sidebar-logo{padding:20px 16px 14px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:10px;overflow:hidden;min-height:68px;}
.sidebar-logo-text{overflow:hidden;white-space:nowrap;transition:opacity .2s;}
.sidebar.collapsed .sidebar-logo-text{opacity:0;width:0;pointer-events:none;}
.brand{font-family:var(--font-b);font-size:22px;font-weight:700;color:var(--gold);letter-spacing:.5px;}
.tagline{font-size:9px;color:var(--muted);letter-spacing:2px;text-transform:uppercase;margin-top:2px;}

/* Toggle button inside sidebar */
.sidebar-toggle{
  width:28px;height:28px;border-radius:6px;border:1px solid var(--border);
  background:var(--card);display:flex;align-items:center;justify-content:center;
  cursor:pointer;flex-shrink:0;color:var(--muted);transition:all .15s;margin-left:auto;
}
.sidebar-toggle:hover{border-color:var(--gold);color:var(--gold);}
.sidebar.collapsed .sidebar-toggle{margin-left:0;}

/* Nav */
.sidebar-nav{padding:8px 0;flex:1;}
.nav-item{
  display:flex;align-items:center;gap:12px;padding:11px 20px;cursor:pointer;
  font-size:14px;color:var(--muted);transition:all .15s;border-left:2px solid transparent;
  user-select:none;white-space:nowrap;overflow:hidden;
}
.nav-item:hover{color:var(--text);background:var(--card);}
.nav-item.active{color:var(--gold);border-left-color:var(--gold);background:var(--gold-dim);}
.nav-item-label{flex:1;overflow:hidden;transition:opacity .2s,width .2s;}
.sidebar.collapsed .nav-item{padding:11px 0;justify-content:center;border-left-color:transparent!important;}
.sidebar.collapsed .nav-item.active{background:var(--gold-dim);}
.sidebar.collapsed .nav-item-label{opacity:0;width:0;pointer-events:none;}
.nav-badge{background:var(--red);color:#fff;border-radius:10px;padding:1px 6px;font-size:10px;font-weight:700;flex-shrink:0;}
.sidebar.collapsed .nav-badge{position:absolute;top:6px;right:6px;width:8px;height:8px;padding:0;border-radius:50%;font-size:0;}

/* Bottom user strip */
.sidebar-user{padding:14px 16px;border-top:1px solid var(--border);display:flex;align-items:center;gap:10px;cursor:pointer;overflow:hidden;flex-shrink:0;}
.sidebar-user:hover{background:var(--card);}
.sidebar-user-info{flex:1;min-width:0;overflow:hidden;transition:opacity .2s,width .2s;}
.sidebar.collapsed .sidebar-user-info{opacity:0;width:0;pointer-events:none;}
.sidebar.collapsed .sidebar-user{justify-content:center;padding:14px 0;}

.avatar{border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;flex-shrink:0;overflow:hidden;position:relative}
.avatar img{width:100%;height:100%;object-fit:cover;border-radius:50%}
.badge{display:inline-block;padding:1px 6px;border-radius:20px;font-size:9px;font-weight:600;letter-spacing:.5px;text-transform:uppercase}
.badge-artist{background:rgba(100,150,255,0.15);color:#7CA0FF}
.badge-label{background:rgba(200,168,75,0.15);color:var(--gold)}
.badge-listener{background:rgba(76,175,128,0.15);color:var(--green)}
.main{flex:1;display:flex;flex-direction:column;overflow:hidden}
.topbar{height:56px;min-height:56px;background:var(--surf);border-bottom:1px solid var(--border);display:flex;align-items:center;padding:0 24px;gap:16px}
.topbar-title{font-family:var(--font-b);font-size:22px;font-weight:600;flex:1}
.search-box{display:flex;align-items:center;gap:8px;background:var(--card);border:1px solid var(--border);border-radius:20px;padding:6px 14px;flex:1;max-width:320px}
.search-box input{background:none;border:none;outline:none;color:var(--text);font-size:13px;font-family:var(--font-u);width:100%}
.search-box input::placeholder{color:var(--muted)}
.icon-btn{width:36px;height:36px;border-radius:50%;background:var(--card);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all .15s;position:relative;color:var(--muted)}
.icon-btn:hover{border-color:var(--gold);color:var(--gold)}
.notif-dot{position:absolute;top:4px;right:4px;width:7px;height:7px;border-radius:50%;background:var(--red);border:1px solid var(--surf)}
.content{flex:1;overflow-y:auto;padding:24px}
.section-title{font-family:var(--font-b);font-size:20px;font-weight:600;margin-bottom:16px;display:flex;align-items:center;gap:10px}
.section-title span{height:1px;flex:1;background:linear-gradient(to right,var(--border),transparent)}
.grid-songs{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:16px;margin-bottom:32px}
.song-card{background:var(--card);border:1px solid var(--border);border-radius:12px;overflow:hidden;cursor:pointer;transition:all .2s;position:relative}
.song-card:hover{border-color:var(--gold);transform:translateY(-2px);box-shadow:0 8px 24px rgba(0,0,0,.4)}
.song-art{width:100%;aspect-ratio:1;background:var(--card2);position:relative;overflow:hidden}
.song-art img{width:100%;height:100%;object-fit:cover}
.song-art-default{width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:28px;background:linear-gradient(135deg,#111114 0%,#1C1C22 100%)}
.play-overlay{position:absolute;inset:0;background:rgba(0,0,0,.45);opacity:0;display:flex;align-items:center;justify-content:center;transition:opacity .15s}
.song-card:hover .play-overlay{opacity:1}
.play-btn-big{width:44px;height:44px;border-radius:50%;background:var(--gold);display:flex;align-items:center;justify-content:center}
.song-info{padding:10px 12px 12px}
.song-title{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.song-artist{font-size:11px;color:var(--muted);margin-top:3px;cursor:pointer}
.song-artist:hover{color:var(--gold)}
.song-meta{display:flex;align-items:center;justify-content:space-between;margin-top:8px}
.song-meta-item{display:flex;align-items:center;gap:4px;font-size:10px;color:var(--muted)}
.trending-badge{position:absolute;top:8px;left:8px;background:var(--gold);color:#000;font-size:9px;font-weight:700;padding:2px 7px;border-radius:10px;letter-spacing:.5px}
.new-badge{position:absolute;top:8px;left:8px;background:var(--green);color:#000;font-size:9px;font-weight:700;padding:2px 7px;border-radius:10px}
.feed-grid{display:grid;grid-template-columns:1fr 300px;gap:24px}
@media(max-width:900px){.feed-grid{grid-template-columns:1fr;}}
@media(max-width:600px){
  .grid-songs{grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px;}
  .content{padding:16px;}
  .topbar{padding:0 12px;}
  .mini-player{padding:0 10px;gap:8px;}
  .player-time{display:none;}
}
.post-card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:16px;margin-bottom:14px}
.post-header{display:flex;align-items:center;gap:10px;margin-bottom:12px}
.post-author{font-size:13px;font-weight:600;cursor:pointer}
.post-author:hover{color:var(--gold)}
.post-time{font-size:11px;color:var(--muted)}
.post-content{font-size:14px;line-height:1.6;color:rgba(240,239,232,.85)}
.post-actions{display:flex;gap:16px;margin-top:12px;padding-top:12px;border-top:1px solid var(--border)}
.post-action-btn{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);cursor:pointer;transition:color .15s;background:none;border:none;font-family:var(--font-u)}
.post-action-btn:hover{color:var(--gold)}
.side-panel{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:16px;margin-bottom:16px}
.side-panel-title{font-size:12px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:1px;margin-bottom:12px}
.artist-row{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border);cursor:pointer}
.artist-row:last-child{border-bottom:none}
.artist-row:hover .artist-row-name{color:var(--gold)}
.artist-row-name{font-size:13px;font-weight:500}
.artist-row-meta{font-size:11px;color:var(--muted)}
.modal-overlay{position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:100;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px);animation:fadeIn .15s}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
.modal{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:28px;width:90%;max-width:480px;max-height:90vh;overflow-y:auto;animation:slideUp .2s}
@keyframes slideUp{from{transform:translateY(20px);opacity:0}to{transform:translateY(0);opacity:1}}
.modal-title{font-family:var(--font-b);font-size:22px;font-weight:600;margin-bottom:20px}
.form-group{margin-bottom:16px}
.form-label{font-size:12px;font-weight:500;color:var(--muted);text-transform:uppercase;letter-spacing:.8px;display:block;margin-bottom:6px}
.form-input{width:100%;background:var(--surf);border:1px solid var(--border);border-radius:8px;padding:10px 14px;color:var(--text);font-size:14px;font-family:var(--font-u);outline:none;transition:border-color .15s}
.form-input:focus{border-color:var(--gold)}
.form-input::placeholder{color:var(--muted2)}
select.form-input{cursor:pointer}
textarea.form-input{resize:vertical;min-height:80px}
.form-file{width:100%;background:var(--surf);border:2px dashed var(--border);border-radius:8px;padding:20px;text-align:center;cursor:pointer;transition:border-color .15s;color:var(--muted);font-size:13px}
.form-file:hover{border-color:var(--gold);color:var(--gold)}
.btn{display:inline-flex;align-items:center;gap:8px;padding:10px 20px;border-radius:8px;font-size:14px;font-weight:500;cursor:pointer;transition:all .15s;border:none;font-family:var(--font-u)}
.btn-primary{background:var(--gold);color:#000}
.btn-primary:hover{background:var(--gold-light)}
.btn-primary:disabled{opacity:.5;cursor:not-allowed}
.btn-outline{background:transparent;border:1px solid var(--border);color:var(--text)}
.btn-outline:hover{border-color:var(--gold);color:var(--gold)}
.btn-ghost{background:transparent;color:var(--muted)}
.btn-ghost:hover{color:var(--text)}
.btn-sm{padding:6px 14px;font-size:12px}
.btn-xs{padding:4px 10px;font-size:11px;border-radius:6px}
.btn-icon{padding:8px;border-radius:8px}
.btn:disabled{opacity:.4;cursor:not-allowed}
.auth-screen{min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--bg);background-image:radial-gradient(ellipse at 20% 50%,rgba(200,168,75,.06) 0%,transparent 60%),radial-gradient(ellipse at 80% 20%,rgba(100,100,200,.04) 0%,transparent 50%)}
.auth-box{width:100%;max-width:420px;padding:20px}
.auth-logo{text-align:center;margin-bottom:32px}
.auth-logo .brand-big{font-family:var(--font-b);font-size:42px;font-weight:700;color:var(--gold)}
.auth-logo .sub{font-size:12px;color:var(--muted);letter-spacing:3px;text-transform:uppercase;margin-top:4px}
.auth-card{background:var(--surf);border:1px solid var(--border);border-radius:16px;padding:28px}
.auth-tabs{display:flex;gap:4px;background:var(--bg);border-radius:8px;padding:4px;margin-bottom:24px}
.auth-tab{flex:1;text-align:center;padding:8px;border-radius:6px;font-size:13px;font-weight:500;cursor:pointer;color:var(--muted);transition:all .15s}
.auth-tab.active{background:var(--card2);color:var(--text)}
.type-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:4px}
.type-card{border:2px solid var(--border);border-radius:10px;padding:12px 8px;text-align:center;cursor:pointer;transition:all .15s;background:var(--bg)}
.type-card:hover{border-color:rgba(200,168,75,.3)}
.type-card.selected{border-color:var(--gold);background:var(--gold-dim)}
.type-card .ti{font-size:20px;margin-bottom:6px}
.type-card .tn{font-size:12px;font-weight:600}
.type-card .td{font-size:10px;color:var(--muted);margin-top:3px;line-height:1.3}
.profile-header{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:28px;display:flex;align-items:flex-start;gap:24px;margin-bottom:24px;position:relative;overflow:hidden}
.profile-header::before{content:'';position:absolute;top:-60px;right:-60px;width:200px;height:200px;border-radius:50%;background:radial-gradient(circle,rgba(200,168,75,.08),transparent 70%)}
.profile-avatar{width:88px;height:88px;border-radius:50%;border:3px solid var(--gold);display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:700;font-family:var(--font-b);flex-shrink:0;overflow:hidden;position:relative}
.profile-avatar img{width:100%;height:100%;object-fit:cover}
.profile-avatar-wrap{position:relative;flex-shrink:0;width:88px;height:88px}
.profile-avatar-edit{position:absolute;inset:0;border-radius:50%;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .2s;cursor:pointer;border:3px solid var(--gold)}
.profile-avatar-wrap:hover .profile-avatar-edit{opacity:1}
.profile-avatar-edit-hint{font-size:10px;color:#fff;text-align:center;margin-top:4px;letter-spacing:.5px}
.profile-name{font-family:var(--font-b);font-size:28px;font-weight:700}
.profile-stats{display:flex;gap:24px;margin-top:12px;flex-wrap:wrap}
.stat{text-align:center}
.stat-num{font-size:18px;font-weight:700;color:var(--gold)}
.stat-label{font-size:11px;color:var(--muted);margin-top:2px}
.profile-actions{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}
.song-list{background:var(--card);border:1px solid var(--border);border-radius:12px;overflow:hidden;margin-bottom:16px}
.song-list-header{display:grid;grid-template-columns:40px 1fr 80px 80px 80px 40px;gap:8px;padding:10px 16px;border-bottom:1px solid var(--border);font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.8px}
.song-row{display:grid;grid-template-columns:40px 1fr 80px 80px 80px 40px;gap:8px;padding:12px 16px;border-bottom:1px solid rgba(42,42,48,.5);align-items:center;cursor:pointer;transition:background .1s}
.song-row:last-child{border-bottom:none}
.song-row:hover{background:var(--card2)}
.song-row-num{font-size:13px;color:var(--muted);font-weight:500}
.song-row-stat{font-size:12px;color:var(--muted);text-align:center}
.mini-player{height:70px;background:var(--surf);border-top:1px solid var(--border);display:flex;align-items:center;padding:0 20px;gap:16px;flex-shrink:0}
.player-art{width:44px;height:44px;border-radius:8px;background:var(--card2);display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;overflow:hidden}
.player-art img{width:100%;height:100%;object-fit:cover}
.player-info{flex:1;min-width:0}
.player-title{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.player-artist{font-size:11px;color:var(--muted);margin-top:2px}
.player-controls{display:flex;align-items:center;gap:12px}
.player-btn{width:36px;height:36px;border-radius:50%;background:var(--card);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all .15s;color:var(--text)}
.player-btn:hover{border-color:var(--gold);color:var(--gold)}
.player-btn.play-main{width:44px;height:44px;background:var(--gold);border-color:var(--gold);color:#000}
.player-btn.play-main:hover{background:var(--gold-light)}
.player-btn.active{border-color:var(--gold);color:var(--gold)}
.progress-bar{flex:1;height:4px;background:var(--muted2);border-radius:2px;cursor:pointer;position:relative;max-width:280px}
.progress-fill{height:100%;background:var(--gold);border-radius:2px;transition:width .1s linear}
.player-time{font-size:11px;color:var(--muted);min-width:70px;text-align:center}
.notif-item{display:flex;gap:12px;padding:14px 0;border-bottom:1px solid var(--border)}
.notif-item:last-child{border-bottom:none}
.notif-dot-u{width:8px;height:8px;border-radius:50%;background:var(--gold);flex-shrink:0;margin-top:5px}
.notif-dot-r{width:8px;height:8px;flex-shrink:0;margin-top:5px}
.notif-text{font-size:13px;line-height:1.5}
.notif-time{font-size:11px;color:var(--muted);margin-top:3px}
.tabs{display:flex;gap:4px;background:var(--card);border:1px solid var(--border);border-radius:10px;padding:4px;margin-bottom:20px;width:fit-content;flex-wrap:wrap}
.tab{padding:7px 18px;border-radius:7px;font-size:13px;font-weight:500;cursor:pointer;color:var(--muted);transition:all .15s}
.tab.active{background:var(--gold);color:#000}
.alert{padding:12px 16px;border-radius:10px;font-size:13px;margin-bottom:16px;display:flex;align-items:flex-start;gap:10px;line-height:1.5}
.alert-info{background:rgba(200,168,75,.1);border:1px solid rgba(200,168,75,.25);color:var(--gold-light)}
.alert-warning{background:rgba(224,85,85,.1);border:1px solid rgba(224,85,85,.25);color:#FF8080}
.alert-success{background:rgba(76,175,128,.1);border:1px solid rgba(76,175,128,.25);color:var(--green)}
.chip{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:20px;font-size:11px;border:1px solid var(--border);color:var(--muted)}
.spinner{width:20px;height:20px;border:2px solid var(--border);border-top-color:var(--gold);border-radius:50%;animation:spin .6s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.loading-center{display:flex;align-items:center;justify-content:center;flex:1;gap:12px;color:var(--muted);font-size:14px}
.playlist-card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:16px;cursor:pointer;transition:all .2s}
.playlist-card:hover{border-color:var(--gold)}
.playlist-art{width:100%;aspect-ratio:1;border-radius:8px;background:var(--card2);display:flex;align-items:center;justify-content:center;font-size:32px;margin-bottom:12px}
.w-full{width:100%}.text-center{text-align:center}.text-muted{color:var(--muted)}.text-gold{color:var(--gold)}.text-sm{font-size:13px}.text-xs{font-size:11px}
.font-bold{font-weight:700}.font-semibold{font-weight:600}.truncate{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.flex{display:flex}.items-center{align-items:center}.justify-between{justify-content:space-between}.gap-2{gap:8px}.gap-3{gap:12px}
.mt-2{margin-top:8px}.mt-4{margin-top:16px}.mb-4{margin-bottom:16px}
.upload-progress{height:4px;background:var(--border);border-radius:2px;margin-top:8px;overflow:hidden}
.upload-progress-fill{height:100%;background:var(--gold);border-radius:2px;transition:width .3s}
`;
const style = document.createElement("style");
style.textContent = css;
document.head.appendChild(style);

const GENRES = ["Afrobeats","Hip-Hop","R&B","Gospel","Dancehall","Amapiano","Pop","Highlife","Drill"];

/* ─── ICON SVG ─── */
const Icon = ({ n, size = 16 }) => {
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2 };
  const paths = {
    home: <svg {...p}><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9,22 9,12 15,12 15,22"/></svg>,
    music: <svg {...p}><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>,
    upload: <svg {...p}><polyline points="16,16 12,12 8,16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.39 18.39A5 5 0 0018 9h-1.26A8 8 0 103 16.3"/></svg>,
    user: <svg {...p}><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
    users: <svg {...p}><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>,
    bell: <svg {...p}><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>,
    search: <svg {...p}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
    play: <svg {...{ ...p, fill: "currentColor", stroke: "none" }}><polygon points="5,3 19,12 5,21"/></svg>,
    pause: <svg {...{ ...p, fill: "currentColor", stroke: "none" }}><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>,
    skip: <svg {...{ ...p, fill: "currentColor", stroke: "none" }}><polygon points="5,4 15,12 5,20"/><rect x="19" y="4" width="2" height="16"/></svg>,
    prev: <svg {...{ ...p, fill: "currentColor", stroke: "none" }}><polygon points="19,20 9,12 19,4"/><rect x="5" y="4" width="2" height="16"/></svg>,
    download: <svg {...p}><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7,10 12,15 17,10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>,
    heart: <svg {...p}><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>,
    heartFill: <svg {...{ ...p, fill: "var(--red)", stroke: "var(--red)" }}><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>,
    share: <svg {...p}><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>,
    plus: <svg {...p}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
    x: <svg {...p}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
    trending: <svg {...p}><polyline points="23,6 13.5,15.5 8.5,10.5 1,18"/><polyline points="17,6 23,6 23,12"/></svg>,
    shuffle: <svg {...p}><polyline points="16,3 21,3 21,8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21,16 21,21 16,21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>,
    logout: <svg {...p}><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16,17 21,12 16,7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
    info: <svg {...p}><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>,
    check: <svg {...{ ...p, strokeWidth: 2.5 }}><polyline points="20,6 9,17 4,12"/></svg>,
    vol: <svg {...p}><polygon points="11,5 6,9 2,9 2,15 6,15 11,19"/><path d="M19.07 4.93a10 10 0 010 14.14"/><path d="M15.54 8.46a5 5 0 010 7.07"/></svg>,
    menu: <svg {...p}><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>,
    chevL: <svg {...p}><polyline points="15,18 9,12 15,6"/></svg>,
    chevR: <svg {...p}><polyline points="9,18 15,12 9,6"/></svg>,
    mic: <svg {...p}><path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z"/><path d="M19 10v2a7 7 0 01-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>,
    grid: <svg {...p}><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>,
    wa: <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347zM12 0C5.373 0 0 5.373 0 12c0 2.125.553 4.122 1.522 5.856L0 24l6.336-1.482A11.955 11.955 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818c-1.947 0-3.764-.546-5.31-1.49l-.38-.226-3.762.88.924-3.638-.247-.4A9.806 9.806 0 012.182 12C2.182 6.56 6.56 2.182 12 2.182c5.44 0 9.818 4.378 9.818 9.818 0 5.44-4.378 9.818-9.818 9.818z"/></svg>,
  };
  return paths[n] || null;
};

/* ─── UTILS ─── */
const timeAgo = (d) => {
  const diff = Date.now() - new Date(d).getTime();
  const m = Math.floor(diff / 60000), h = Math.floor(diff / 3600000), da = Math.floor(diff / 86400000);
  if (m < 1) return "just now"; if (m < 60) return `${m}m ago`; if (h < 24) return `${h}h ago`; return `${da}d ago`;
};
const fmtNum = (n) => n >= 1000 ? (n/1000).toFixed(1) + "K" : String(n||0);
const Av = ({ user, size = 36 }) => {
  const init  = user.name?.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase() || "?";
  const color = user.profile_color || user.profileColor || "#C8A84B";
  const bg    = color.startsWith("#") ? color + "22" : "var(--card2)";
  const fg    = color.startsWith("#") ? color : "var(--gold)";
  if (user.profile_pic) {
    return (
      <div className="avatar" style={{ width: size, height: size }}>
        <img src={mediaUrl(user.profile_pic)} alt={user.name} />
      </div>
    );
  }
  return <div className="avatar" style={{ width: size, height: size, fontSize: size*.38, background: bg, color: fg }}>{init}</div>;
};

/* ─── DOWNLOAD HELPER ─── */
async function triggerDownload(song) {
  try {
    const { blob, filename } = await songsApi.downloadFile(song.id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (e) {
    alert("Download failed: " + e.message);
  }
}

/* ─── PROFILE PIC AVATAR (with edit overlay for owner) ─── */
function ProfilePicAvatar({ user, isOwner, onUploaded }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const color = user.profile_color || "#C8A84B";

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("picture", file);
      const updated = await usersApi.update(user.id, fd);
      onUploaded(updated);
    } catch (err) {
      alert("Upload failed: " + err.message);
    } finally { setUploading(false); }
  };

  const avatarContent = user.profile_pic
    ? <img src={mediaUrl(user.profile_pic)} alt={user.name} style={{ width:"100%", height:"100%", objectFit:"cover" }} />
    : <span style={{ fontFamily:"var(--font-b)", fontSize:32, color }}>{user.name?.charAt(0)}</span>;

  return (
    <div className="profile-avatar-wrap">
      <div className="profile-avatar" style={{ background: color + "22" }}>
        {uploading ? <div className="spinner" /> : avatarContent}
      </div>
      {isOwner && !uploading && (
        <label className="profile-avatar-edit" title="Change profile picture" style={{ cursor:"pointer" }}>
          <div style={{ textAlign:"center" }}>
            <Icon n="upload" size={18} style={{ color:"#fff" }} />
            <div className="profile-avatar-edit-hint">Change</div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" style={{ display:"none" }} onChange={handleFile} />
        </label>
      )}
    </div>
  );
}

/* ─── HOOKS ─── */
function useApi(fn, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await fn()); } catch (e) { setError(e.message); } finally { setLoading(false); }
  }, deps);
  useEffect(() => { load(); }, [load]);
  return { data, loading, error, reload: load };
}

/* ─── MINI PLAYER ─── */
function MiniPlayer({ song, playing, onToggle, onPrev, onNext }) {
  const [prog, setProg] = useState(0);
  const [vol, setVol] = useState(80);
  const audioRef = useRef(null);

  useEffect(() => {
    if (!song?.audioPath) return;
    if (!audioRef.current) audioRef.current = new Audio();
    const a = audioRef.current;
    a.src = mediaUrl(song.audioPath);
    a.volume = vol / 100;
    if (playing) a.play().catch(() => {});
    else a.pause();
    const onTime = () => setProg((a.currentTime / (a.duration || 1)) * 100);
    const onEnd = () => { setProg(0); onNext(); };
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("ended", onEnd);
    return () => { a.removeEventListener("timeupdate", onTime); a.removeEventListener("ended", onEnd); };
  }, [song, playing]);

  useEffect(() => { if (audioRef.current) audioRef.current.volume = vol / 100; }, [vol]);

  if (!song) return null;
  return (
    <div className="mini-player">
      <div className="player-art">
        {song.artworkPath ? <img src={mediaUrl(song.artworkPath)} alt="" /> : <img src="/default-artwork.svg" alt="ZedHitUp" style={{width:"100%",height:"100%",objectFit:"cover",opacity:0.9}} />}
      </div>
      <div className="player-info">
        <div className="player-title">{song.title}</div>
        <div className="player-artist">{song.artistName}</div>
      </div>
      <div className="player-controls">
        <button className="player-btn" onClick={onPrev}><Icon n="prev" size={16} /></button>
        <button className="player-btn play-main" onClick={onToggle}><Icon n={playing ? "pause" : "play"} size={18} /></button>
        <button className="player-btn" onClick={onNext}><Icon n="skip" size={16} /></button>
      </div>
      <div className="player-time">{song.duration || "—"}</div>
      <div className="progress-bar" onClick={e => {
        const r = e.currentTarget.getBoundingClientRect();
        const p = ((e.clientX - r.left) / r.width);
        setProg(p * 100);
        if (audioRef.current && audioRef.current.duration) audioRef.current.currentTime = audioRef.current.duration * p;
      }}>
        <div className="progress-fill" style={{ width: prog + "%" }} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Icon n="vol" size={13} style={{ color: "var(--muted)" }} />
        <input type="range" min={0} max={100} value={vol} onChange={e => setVol(+e.target.value)}
          style={{ width: 70, accentColor: "var(--gold)", cursor: "pointer" }} />
      </div>
    </div>
  );
}

/* ─── SONG CARD ─── */
function SongCard({ song, onPlay, currentUser, onArtistClick, onLike, onDownload }) {
  const isNew = (Date.now() - new Date(song.uploadDate || song.upload_date).getTime()) < 7 * 86400000;
  return (
    <div className="song-card">
      <div className="song-art" onClick={() => onPlay(song)}>
        {song.trending && <span className="trending-badge">🔥 Hot</span>}
        {!song.trending && isNew && <span className="new-badge">New</span>}
        {song.artworkPath ? <img src={mediaUrl(song.artworkPath)} alt={song.title} /> : <div className="song-art-default"><img src="/default-artwork.svg" alt="ZedHitUp" style={{width:"70%",height:"70%",objectFit:"contain",opacity:0.85}} /></div>}
        <div className="play-overlay"><div className="play-btn-big"><Icon n="play" size={18} /></div></div>
      </div>
      <div className="song-info">
        <div className="song-title" title={song.title}>{song.title}</div>
        <div className="song-artist" onClick={() => onArtistClick(song.artistId)}>{song.artistName}</div>
        <div className="song-meta">
          <span className="song-meta-item"><Icon n="download" size={10} />{fmtNum(song.downloads)}</span>
          <div style={{ display: "flex", gap: 4 }}>
            <button className="btn btn-ghost btn-xs" onClick={() => onLike(song)} style={{ padding: "4px 6px", color: song.liked ? "var(--red)" : "var(--muted)" }}>
              <Icon n={song.liked ? "heartFill" : "heart"} size={13} />
            </button>
            <button className="btn btn-ghost btn-xs" onClick={() => onDownload(song)} style={{ padding: "4px 6px" }}>
              <Icon n="download" size={13} style={{ color: "var(--gold)" }} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── POST CARD ─── */
function PostCard({ post, currentUser, onLike, onProfileClick }) {
  const typeBadge = { announcement: { label: "📢 Announcement", cls: "badge-artist" }, concert: { label: "🎪 Concert", cls: "badge-label" }, news: { label: "📰 News", cls: "badge-listener" } }[post.type] || {};
  return (
    <div className="post-card">
      <div className="post-header">
        <div style={{ cursor: "pointer" }} onClick={() => onProfileClick(post.authorId)}>
          <Av user={{ name: post.authorName, profile_color: post.authorColor }} size={38} />
        </div>
        <div>
          <div className="post-author" onClick={() => onProfileClick(post.authorId)}>{post.authorName}</div>
          <div className="post-time">{timeAgo(post.createdAt || post.created_at)}</div>
        </div>
        <span style={{ marginLeft: "auto" }} className={`badge ${typeBadge.cls}`}>{typeBadge.label}</span>
      </div>
      {post.mediaPath && (
        <div style={{ marginBottom: 12, borderRadius: 8, overflow: "hidden" }}>
          {post.mediaPath.match(/\.(mp4|webm)$/i)
            ? <video src={mediaUrl(post.mediaPath)} controls style={{ width: "100%", maxHeight: 200, objectFit: "cover" }} />
            : <img src={mediaUrl(post.mediaPath)} alt="" style={{ width: "100%", maxHeight: 200, objectFit: "cover" }} />}
        </div>
      )}
      <div className="post-content">{post.content}</div>
      <div className="post-actions">
        <button className="post-action-btn" onClick={() => onLike(post)} style={{ color: post.liked ? "var(--red)" : "var(--muted)" }}>
          <Icon n={post.liked ? "heartFill" : "heart"} size={14} />{post.likeCount || 0}
        </button>
        <button className="post-action-btn" onClick={() => whatsappShare(`"${post.content.slice(0,80)}..." — ${post.authorName} on ZedHitUp`, window.location.href)}>
          <Icon n="wa" size={14} style={{ color: "#25D366" }} />Share
        </button>
      </div>
    </div>
  );
}

/* ─── UPLOAD MODAL ─── */
function UploadModal({ type, currentUser, onClose, onDone }) {
  const [form, setForm] = useState({ title: "", genre: "Afrobeats", postType: "announcement", content: "", name: "" });
  const [audioFile, setAudioFile] = useState(null);
  const [artworkFile, setArtworkFile] = useState(null);
  const [mediaFile, setMediaFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const upd = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async () => {
    setErr(""); setLoading(true);
    try {
      if (type === "song") {
        if (!form.title.trim()) { setErr("Song title is required"); return; }
        const fd = new FormData();
        fd.append("title", form.title.trim());
        fd.append("genre", form.genre);
        if (audioFile) fd.append("audio", audioFile);
        if (artworkFile) fd.append("artwork", artworkFile);
        await songsApi.upload(fd);
      } else if (type === "post") {
        if (!form.content.trim()) { setErr("Post content is required"); return; }
        const fd = new FormData();
        fd.append("type", form.postType);
        fd.append("content", form.content.trim());
        if (mediaFile) fd.append("media", mediaFile);
        await postsApi.create(fd);
      } else if (type === "playlist") {
        if (!form.name.trim()) { setErr("Playlist name is required"); return; }
        await playlistsApi.create(form.name.trim());
      }
      onDone();
      onClose();
    } catch (e) { setErr(e.message); } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <div className="modal-title">{{ song: "Upload Song", post: "Create Post", playlist: "New Playlist" }[type]}</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><Icon n="x" size={18} /></button>
        </div>
        {err && <div className="alert alert-warning" style={{ marginBottom: 14 }}><Icon n="info" size={14} />{err}</div>}

        {type === "song" && <>
          <div className="form-group"><label className="form-label">Song Title *</label><input className="form-input" placeholder="Enter song title" value={form.title} onChange={e => upd("title", e.target.value)} /></div>
          <div className="form-group"><label className="form-label">Genre</label>
            <select className="form-input" value={form.genre} onChange={e => upd("genre", e.target.value)}>
              {GENRES.map(g => <option key={g}>{g}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Audio File {audioFile && <span style={{ color: "var(--green)" }}>✓ {audioFile.name}</span>}</label>
            <label className="form-file">
              <Icon n="upload" size={20} /><div style={{ marginTop: 6 }}>Click to select audio (MP3, WAV, FLAC)</div>
              <div style={{ fontSize: 11, marginTop: 4, color: "var(--muted2)" }}>Max 80MB</div>
              <input type="file" accept="audio/*" style={{ display: "none" }} onChange={e => setAudioFile(e.target.files[0])} />
            </label>
          </div>
          <div className="form-group">
            <label className="form-label">Artwork (Optional) {artworkFile && <span style={{ color: "var(--green)" }}>✓</span>}</label>
            <label className="form-file" style={{ padding: 12 }}>
              <div style={{ fontSize: 12 }}>Cover art — JPG/PNG — 1:1 recommended • ZedHitUp logo used if not provided</div>
              <input type="file" accept="image/*" style={{ display: "none" }} onChange={e => setArtworkFile(e.target.files[0])} />
            </label>
          </div>
        </>}

        {type === "post" && <>
          <div className="form-group"><label className="form-label">Post Type</label>
            <select className="form-input" value={form.postType} onChange={e => upd("postType", e.target.value)}>
              <option value="announcement">📢 Announcement</option>
              {currentUser.type === "label" && <><option value="concert">🎪 Concert Advert</option><option value="news">📰 News</option></>}
            </select>
          </div>
          <div className="form-group"><label className="form-label">Content *</label><textarea className="form-input" placeholder="Write your post..." rows={4} value={form.content} onChange={e => upd("content", e.target.value)} /></div>
          <div className="form-group">
            <label className="form-label">Media (Optional) {mediaFile && <span style={{ color: "var(--green)" }}>✓ {mediaFile.name}</span>}</label>
            <label className="form-file"><div style={{ fontSize: 12 }}>Attach image, short video, or audio clip</div><input type="file" accept="image/*,video/*,audio/*" style={{ display: "none" }} onChange={e => setMediaFile(e.target.files[0])} /></label>
          </div>
        </>}

        {type === "playlist" && <>
          <div className="form-group"><label className="form-label">Playlist Name *</label><input className="form-input" placeholder="e.g. Top Zambian Hits" value={form.name} onChange={e => upd("name", e.target.value)} /></div>
        </>}

        <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" style={{ flex: 1, justifyContent: "center" }} onClick={submit} disabled={loading}>
            {loading ? <><div className="spinner" style={{ width: 16, height: 16 }} />Uploading...</> : { song: "Upload Song", post: "Post", playlist: "Create" }[type]}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── HOME FEED ─── */
function HomeFeed({ currentUser, onPlay, onProfileClick }) {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [songsList, setSongs] = useState([]);
  const [postsList, setPosts] = useState([]);
  const [artists, setArtists] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [s, p, a] = await Promise.all([
          songsApi.list({ limit: 20, sort: "recent" }),
          postsApi.list({ limit: 20 }),
          usersApi.list({ type: "artist" }),
        ]);
        setSongs(s.songs || []);
        setPosts(p);
        setArtists(a);
      } catch {}
      setLoading(false);
    })();
  }, []);

  const doSearch = async () => {
    if (!search.trim()) { setQuery(""); return; }
    setQuery(search);
    const r = await songsApi.list({ search, limit: 30 });
    setSongs(r.songs || []);
  };

  const handleLike = async (song) => {
    await songsApi.like(song.id);
    setSongs(ss => ss.map(s => s.id === song.id ? { ...s, liked: !s.liked, likeCount: s.likeCount + (s.liked ? -1 : 1) } : s));
  };

  const handlePostLike = async (post) => {
    await postsApi.like(post.id);
    setPosts(ps => ps.map(p => p.id === post.id ? { ...p, liked: !p.liked, likeCount: p.likeCount + (p.liked ? -1 : 1) } : p));
  };

  const handleDownload = async (song) => {
    await triggerDownload(song);
    setSongs(ss => ss.map(s => s.id === song.id ? { ...s, downloads: (s.downloads || 0) + 1 } : s));
  };

  const trending = songsList.filter(s => s.trending);
  const recent = songsList;
  const suggestedArtists = artists.filter(a => !currentUser.following?.includes(a.id) && a.id !== currentUser.id).slice(0, 5);

  if (loading) return <div className="loading-center"><div className="spinner" />Loading feed...</div>;

  return (
    <div className="content">
      <div style={{ display: "flex", gap: 10, marginBottom: 24 }}>
        <div className="search-box" style={{ maxWidth: "100%", flex: 1 }}>
          <Icon n="search" size={14} style={{ color: "var(--muted)" }} />
          <input placeholder="Search songs, artists..." value={search} onChange={e => { setSearch(e.target.value); if (!e.target.value) { setQuery(""); songsApi.list({ limit: 20, sort: "recent" }).then(r => setSongs(r.songs||[])); } }} onKeyDown={e => e.key === "Enter" && doSearch()} />
        </div>
        <button className="btn btn-outline btn-sm" onClick={doSearch}>Search</button>
      </div>

      {!query ? (
        <div className="feed-grid">
          <div>
            {trending.length > 0 && <>
              <div className="section-title"><Icon n="trending" size={18} style={{ color: "var(--gold)" }} />Trending Now<span /></div>
              <div className="grid-songs">{trending.slice(0, 6).map(s => <SongCard key={s.id} song={s} onPlay={onPlay} currentUser={currentUser} onArtistClick={onProfileClick} onLike={handleLike} onDownload={handleDownload} />)}</div>
            </>}
            <div className="section-title"><Icon n="music" size={18} style={{ color: "var(--gold)" }} />Latest Releases<span /></div>
            <div className="grid-songs">{recent.map(s => <SongCard key={s.id} song={s} onPlay={onPlay} currentUser={currentUser} onArtistClick={onProfileClick} onLike={handleLike} onDownload={handleDownload} />)}</div>
            <div className="section-title"><Icon n="mic" size={18} style={{ color: "var(--gold)" }} />Artist & Label Updates<span /></div>
            {postsList.map(p => <PostCard key={p.id} post={p} currentUser={currentUser} onLike={handlePostLike} onProfileClick={onProfileClick} />)}
          </div>
          <div>
            <div className="side-panel">
              <div className="side-panel-title">Discover Artists</div>
              {suggestedArtists.map(a => (
                <div key={a.id} className="artist-row">
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1 }} onClick={() => onProfileClick(a.id)}>
                    <Av user={a} size={34} />
                    <div><div className="artist-row-name">{a.name}</div><div className="artist-row-meta">{a.genre} · {fmtNum(a.followerCount)} followers</div></div>
                  </div>
                  <button className="btn btn-outline btn-xs" onClick={async () => {
                    await usersApi.follow(a.id);
                    setArtists(as => as.map(x => x.id === a.id ? { ...x, followerCount: (x.followerCount||0) + 1 } : x));
                  }}>Follow</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="section-title"><Icon n="search" size={18} style={{ color: "var(--gold)" }} />Results for "{query}"<span /></div>
          {songsList.length === 0
            ? <div style={{ textAlign: "center", padding: "40px", color: "var(--muted)" }}>No results found</div>
            : <div className="grid-songs">{songsList.map(s => <SongCard key={s.id} song={s} onPlay={onPlay} currentUser={currentUser} onArtistClick={onProfileClick} onLike={handleLike} onDownload={handleDownload} />)}</div>}
        </>
      )}
    </div>
  );
}

/* ─── ARTIST PROFILE ─── */
function ArtistProfile({ artistId, currentUser, onPlay }) {
  const { data: artist, loading, reload } = useApi(() => usersApi.get(artistId), [artistId]);
  const { data: songsData, reload: reloadSongs } = useApi(() => songsApi.list({ artistId, limit: 50 }), [artistId]);
  const { data: postsList } = useApi(() => postsApi.list({ authorId: artistId }), [artistId]);
  const [tab, setTab] = useState("songs");
  const [following, setFollowing] = useState(false);

  useEffect(() => { if (artist) setFollowing(artist.isFollowing); }, [artist]);

  const handleFollow = async () => {
    await usersApi.follow(artistId);
    setFollowing(f => !f);
    reload();
  };

  const handleAddToLabel = async () => {
    if (currentUser.type !== "label") return;
    const label = await labelsApi.get(currentUser.label_id).catch(() => null);
    if (!label) { alert("No label found for your account"); return; }
    await labelsApi.addArtist(label.id, artistId);
    alert("Artist added to your label!");
    reload();
  };

  const handleDownload = async (song) => {
    await triggerDownload(song);
    reloadSongs();
  };

  if (loading) return <div className="loading-center"><div className="spinner" />Loading profile...</div>;
  if (!artist) return <div className="content"><div style={{ color: "var(--muted)" }}>Artist not found.</div></div>;

  const songs = songsData?.songs || [];
  const isMe = artist.id === currentUser.id;
  const isLabel = currentUser.type === "label";
  const inLabel = !!artist.label_id;

  return (
    <div className="content">
      <div className="profile-header">
        <ProfilePicAvatar user={artist} isOwner={isMe} onUploaded={(updated) => { reload(); }} />
        <div className="profile-info">
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div className="profile-name">{artist.name}</div>
            <span className="badge badge-artist">Artist</span>
            {artist.label && <span className="chip" style={{ color: "var(--gold)", borderColor: "var(--gold-dim)" }}>🏢 {artist.label.name}</span>}
          </div>
          {artist.genre && <div style={{ color: "var(--muted)", fontSize: 13, marginTop: 4 }}>{artist.genre}</div>}
          {artist.bio && <div style={{ fontSize: 14, marginTop: 6, color: "rgba(240,239,232,.7)" }}>{artist.bio}</div>}
          <div className="profile-stats">
            <div className="stat"><div className="stat-num">{fmtNum(artist.songCount)}</div><div className="stat-label">Songs</div></div>
            <div className="stat"><div className="stat-num">{fmtNum(artist.totalDownloads)}</div><div className="stat-label">Downloads</div></div>
            <div className="stat"><div className="stat-num">{fmtNum(artist.followerCount)}</div><div className="stat-label">Followers</div></div>
          </div>
          <div className="profile-actions">
            {!isMe && <button className={`btn ${following ? "btn-outline" : "btn-primary"} btn-sm`} onClick={handleFollow}>{following ? "✓ Following" : "+ Follow"}</button>}
            {isLabel && !inLabel && !isMe && (
              <button className="btn btn-outline btn-sm" onClick={handleAddToLabel} style={{ borderColor: "var(--gold)", color: "var(--gold)" }}>
                <Icon n="plus" size={14} />Add to Label
              </button>
            )}
            <button className="btn btn-outline btn-sm" onClick={() => whatsappShare(`Check out ${artist.name} on ZedHitUp!`, `${window.location.origin}/artist/${artist.id}`)}>
              <Icon n="wa" size={13} style={{ color: "#25D366" }} />Share
            </button>
          </div>
        </div>
      </div>

      <div className="tabs">
        {["songs","posts"].map(t => <div key={t} className={`tab ${tab===t?"active":""}`} onClick={() => setTab(t)} style={{ textTransform: "capitalize" }}>{t}</div>)}
      </div>

      {tab === "songs" && (
        <div className="song-list">
          <div className="song-list-header"><span>#</span><span>Title</span><span>Downloads</span><span>Likes</span><span>Duration</span><span /></div>
          {songs.length === 0 && <div style={{ padding: 24, textAlign: "center", color: "var(--muted)" }}>No songs yet</div>}
          {songs.map((s, i) => (
            <div key={s.id} className="song-row" onClick={() => onPlay(s)}>
              <div className="song-row-num">{i + 1}</div>
              <div><div style={{ fontWeight: 600 }}>{s.title}</div><div style={{ fontSize: 11, color: "var(--muted)" }}>{s.genre} · {timeAgo(s.uploadDate)}</div></div>
              <div className="song-row-stat">{fmtNum(s.downloads)}</div>
              <div className="song-row-stat">{s.likeCount}</div>
              <div className="song-row-stat">{s.duration}</div>
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button className="btn btn-ghost btn-xs btn-icon" onClick={e => { e.stopPropagation(); handleDownload(s); }}><Icon n="download" size={14} style={{ color: "var(--gold)" }} /></button>
                <button className="btn btn-ghost btn-xs btn-icon" onClick={e => { e.stopPropagation(); whatsappShare(`Listen to "${s.title}" by ${s.artistName} on ZedHitUp!`, `${window.location.origin}/song/${s.id}`); }}><Icon n="wa" size={13} style={{ color: "#25D366" }} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "posts" && (
        (postsList||[]).length === 0
          ? <div style={{ textAlign: "center", padding: 40, color: "var(--muted)" }}>No posts yet</div>
          : (postsList||[]).map(p => <PostCard key={p.id} post={p} currentUser={currentUser} onLike={async (post) => { await postsApi.like(post.id); }} onProfileClick={() => {}} />)
      )}
    </div>
  );
}

/* ─── LABEL PROFILE ─── */
function LabelProfile({ labelUserId, currentUser, onPlay, onProfileClick }) {
  const { data: user } = useApi(() => usersApi.get(labelUserId), [labelUserId]);
  const { data: label, reload } = useApi(async () => {
    const u = await usersApi.get(labelUserId);
    if (!u.label_id) return null;
    return labelsApi.get(u.label_id);
  }, [labelUserId]);
  const { data: postsList } = useApi(() => postsApi.list({ authorId: labelUserId }), [labelUserId]);
  const [tab, setTab] = useState("artists");

  if (!user || !label) return <div className="loading-center"><div className="spinner" />Loading...</div>;

  const isMe = user.id === currentUser.id;

  return (
    <div className="content">
      <div className="profile-header">
        <ProfilePicAvatar user={user} isOwner={isMe} onUploaded={() => reload()} />
        <div className="profile-info">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="profile-name">{user.name}</div>
            <span className="badge badge-label">Label</span>
            {user.approved && <span className="chip" style={{ color: "var(--green)", borderColor: "var(--green)" }}><Icon n="check" size={10} />Verified</span>}
          </div>
          {user.bio && <div style={{ fontSize: 14, marginTop: 6, color: "rgba(240,239,232,.7)" }}>{user.bio}</div>}
          <div className="profile-stats">
            <div className="stat"><div className="stat-num">{(label.artists||[]).length}</div><div className="stat-label">Artists</div></div>
            <div className="stat"><div className="stat-num">{(label.songs||[]).length}</div><div className="stat-label">Songs</div></div>
            <div className="stat"><div className="stat-num">{(label.playlists||[]).length}</div><div className="stat-label">Playlists</div></div>
          </div>
          <div className="profile-actions">
            <button className="btn btn-outline btn-sm" onClick={() => whatsappShare(`${user.name} — Record Label on ZedHitUp`, `${window.location.origin}/label/${labelUserId}`)}>
              <Icon n="wa" size={13} style={{ color: "#25D366" }} />Share
            </button>
          </div>
        </div>
      </div>

      <div className="tabs">
        {["artists","songs","playlists","posts"].map(t => <div key={t} className={`tab ${tab===t?"active":""}`} onClick={() => setTab(t)} style={{ textTransform: "capitalize" }}>{t}</div>)}
      </div>

      {tab === "artists" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: 16 }}>
          {(label.artists||[]).length === 0 && <div style={{ color: "var(--muted)" }}>No artists signed yet.</div>}
          {(label.artists||[]).map(a => (
            <div key={a.id} className="song-card" style={{ padding: 16, cursor: "pointer" }} onClick={() => onProfileClick(a.id)}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <Av user={a} size={44} />
                <div><div style={{ fontWeight: 600 }}>{a.name}</div><div style={{ fontSize: 11, color: "var(--muted)" }}>{a.genre}</div></div>
              </div>
              <div style={{ display: "flex", gap: 16 }}>
                <div className="stat"><div className="stat-num" style={{ fontSize: 14 }}>{a.song_count||0}</div><div className="stat-label">Songs</div></div>
                <div className="stat"><div className="stat-num" style={{ fontSize: 14 }}>{fmtNum(a.follower_count||0)}</div><div className="stat-label">Followers</div></div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "songs" && (
        <div className="grid-songs">
          {(label.songs||[]).map(s => <SongCard key={s.id} song={{ ...s, artistName: s.artist_name, likeCount: s.like_count, artworkPath: s.artwork_path, audioPath: s.audio_path, uploadDate: s.upload_date }} onPlay={onPlay} currentUser={currentUser} onArtistClick={onProfileClick} onLike={async () => {}} onDownload={async (song) => { await triggerDownload(song); }} />)}
        </div>
      )}

      {tab === "playlists" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", gap: 16 }}>
          {(label.playlists||[]).length === 0 && <div style={{ color: "var(--muted)" }}>No playlists yet.</div>}
          {(label.playlists||[]).map(pl => <div key={pl.id} className="playlist-card"><div className="playlist-art">🎶</div><div style={{ fontWeight: 600 }}>{pl.name}</div><div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>{pl.songCount||0} songs</div></div>)}
        </div>
      )}

      {tab === "posts" && (
        (postsList||[]).length === 0
          ? <div style={{ textAlign: "center", padding: 40, color: "var(--muted)" }}>No posts yet</div>
          : (postsList||[]).map(p => <PostCard key={p.id} post={p} currentUser={currentUser} onLike={async (post) => { await postsApi.like(post.id); }} onProfileClick={onProfileClick} />)
      )}
    </div>
  );
}

/* ─── MY LIBRARY ─── */
function MyLibrary({ currentUser, onPlay, onRefreshUser }) {
  const { data: mySongs, reload: reloadSongs } = useApi(() => songsApi.list({ artistId: currentUser.id, limit: 100 }), [currentUser.id]);
  const { data: myPlaylists, reload: reloadPlaylists } = useApi(() => playlistsApi.list({ labelId: currentUser.label_id }), [currentUser.label_id]);
  const { data: likedSongs } = useApi(() => songsApi.list({ limit: 50 }), []);
  const [modal, setModal] = useState(null);
  const [tab, setTab] = useState("songs");

  const isInactive = currentUser.type !== "listener" && (Date.now() - new Date(currentUser.last_activity).getTime()) > 30 * 86400000;
  const canUpload = ["artist","label"].includes(currentUser.type);
  const songs = mySongs?.songs || [];
  const liked = (likedSongs?.songs || []).filter(s => s.liked);

  return (
    <div className="content">
      {modal && <UploadModal type={modal} currentUser={currentUser} onClose={() => setModal(null)} onDone={() => { reloadSongs(); reloadPlaylists(); onRefreshUser(); }} />}

      {isInactive && <div className="alert alert-warning"><Icon n="bell" size={14} /><div><strong>Activity Reminder:</strong> You haven't uploaded content in 30+ days. Upload a song, clip, or post to keep your account active.</div></div>}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div className="section-title" style={{ margin: 0 }}><Icon n="music" size={18} style={{ color: "var(--gold)" }} />My Library</div>
        <div style={{ display: "flex", gap: 8 }}>
          {canUpload && <button className="btn btn-outline btn-sm" onClick={() => setModal("post")}><Icon n="plus" size={14} />New Post</button>}
          {currentUser.type === "label" && <button className="btn btn-outline btn-sm" onClick={() => setModal("playlist")}><Icon n="grid" size={14} />Playlist</button>}
          {canUpload && <button className="btn btn-primary btn-sm" onClick={() => setModal("song")}><Icon n="upload" size={14} />Upload Song</button>}
        </div>
      </div>

      <div className="tabs">
        {canUpload && <div className={`tab ${tab==="songs"?"active":""}`} onClick={() => setTab("songs")}>My Songs ({songs.length})</div>}
        {currentUser.type === "label" && <div className={`tab ${tab==="playlists"?"active":""}`} onClick={() => setTab("playlists")}>Playlists</div>}
        <div className={`tab ${tab==="liked"?"active":""}`} onClick={() => setTab("liked")}>Liked ({liked.length})</div>
      </div>

      {tab === "songs" && (
        <div className="song-list">
          <div className="song-list-header"><span>#</span><span>Title</span><span>Downloads</span><span>Likes</span><span>Uploaded</span><span /></div>
          {songs.length === 0 && <div style={{ padding: 32, textAlign: "center", color: "var(--muted)" }}>No songs yet — click Upload Song to get started!</div>}
          {songs.map((s, i) => (
            <div key={s.id} className="song-row" onClick={() => onPlay(s)}>
              <div className="song-row-num">{i + 1}</div>
              <div><div style={{ fontWeight: 600 }}>{s.title}</div><div style={{ fontSize: 11, color: "var(--muted)" }}>{s.genre}</div></div>
              <div className="song-row-stat">{fmtNum(s.downloads)}</div>
              <div className="song-row-stat">{s.likeCount}</div>
              <div className="song-row-stat">{timeAgo(s.uploadDate)}</div>
              <div></div>
            </div>
          ))}
        </div>
      )}

      {tab === "playlists" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", gap: 16 }}>
          {(myPlaylists||[]).length === 0 && <div style={{ color: "var(--muted)" }}>No playlists yet.</div>}
          {(myPlaylists||[]).map(pl => <div key={pl.id} className="playlist-card"><div className="playlist-art">🎶</div><div style={{ fontWeight: 600 }}>{pl.name}</div><div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>{pl.songCount||0} songs</div></div>)}
        </div>
      )}

      {tab === "liked" && (
        <div className="grid-songs">
          {liked.length === 0 && <div style={{ color: "var(--muted)" }}>No liked songs yet.</div>}
          {liked.map(s => <SongCard key={s.id} song={s} onPlay={onPlay} currentUser={currentUser} onArtistClick={() => {}} onLike={async () => {}} onDownload={async (song) => { await triggerDownload(song); }} />)}
        </div>
      )}
    </div>
  );
}

/* ─── NOTIFICATIONS VIEW ─── */
function NotificationsView({ currentUser, onUnreadChange }) {
  const { data, loading, reload } = useApi(() => notifsApi.list(), []);
  useEffect(() => {
    if (data) { notifsApi.markAllRead(); onUnreadChange(0); }
  }, [data]);
  const notifs = data?.notifications || [];
  return (
    <div className="content" style={{ maxWidth: 480 }}>
      <div className="section-title"><Icon n="bell" size={18} style={{ color: "var(--gold)" }} />Notifications<span /></div>
      {loading && <div className="loading-center"><div className="spinner" /></div>}
      {!loading && notifs.length === 0 && <div style={{ textAlign: "center", padding: 40, color: "var(--muted)" }}>🔔 No notifications yet</div>}
      {notifs.map(n => (
        <div key={n.id} className="notif-item">
          {!n.read ? <div className="notif-dot-u" /> : <div className="notif-dot-r" />}
          <div><div className="notif-text">{n.text}</div><div className="notif-time">{timeAgo(n.created_at)}</div></div>
        </div>
      ))}
    </div>
  );
}

/* ─── EXPLORE ─── */
function ExploreView({ currentUser, onPlay, onProfileClick }) {
  const [genre, setGenre] = useState("All");
  const params = genre === "All" ? { limit: 40 } : { genre, limit: 40 };
  const { data: songsData } = useApi(() => songsApi.list(params), [genre]);
  const { data: allArtists } = useApi(() => usersApi.list({ type: "artist" }), []);
  const songsList = songsData?.songs || [];

  const handleLike = async (song) => { await songsApi.like(song.id); };

  return (
    <div className="content">
      <div className="section-title"><Icon n="search" size={18} style={{ color: "var(--gold)" }} />Explore Music<span /></div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 24 }}>
        {["All", ...GENRES].map(g => (
          <div key={g} className="chip" style={genre===g?{borderColor:"var(--gold)",color:"var(--gold)",background:"var(--gold-dim)",cursor:"pointer"}:{cursor:"pointer"}} onClick={() => setGenre(g)}>{g}</div>
        ))}
      </div>
      <div className="grid-songs">
        {songsList.map(s => <SongCard key={s.id} song={s} onPlay={onPlay} currentUser={currentUser} onArtistClick={onProfileClick} onLike={handleLike} onDownload={async (song) => { await triggerDownload(song); }} />)}
      </div>
      <div className="section-title" style={{ marginTop: 12 }}><Icon n="users" size={18} style={{ color: "var(--gold)" }} />All Artists<span /></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", gap: 16 }}>
        {(allArtists||[]).map(a => (
          <div key={a.id} className="song-card" style={{ padding: 16 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 8, cursor: "pointer" }} onClick={() => onProfileClick(a.id)}>
              <Av user={a} size={56} />
              <div style={{ fontWeight: 600 }}>{a.name}</div>
              <div style={{ fontSize: 11, color: "var(--muted)" }}>{a.genre}</div>
              <div style={{ fontSize: 11, color: "var(--muted)" }}>{a.songCount||0} songs · {fmtNum(a.followerCount||0)} followers</div>
            </div>
            {a.id !== currentUser.id && <button className="btn btn-outline btn-sm w-full" style={{ marginTop: 10, justifyContent: "center" }} onClick={async () => { await usersApi.follow(a.id); }}>+ Follow</button>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── AUTH SCREEN ─── */
function AuthScreen({ onLogin }) {
  const [tab, setTab] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "", type: "listener", genre: "Afrobeats" });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [success, setSuccess] = useState("");
  const upd = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleLogin = async () => {
    setErr(""); setLoading(true);
    try { const user = await auth.login(form.email, form.password); onLogin(user); }
    catch (e) { setErr(e.message); } finally { setLoading(false); }
  };

  const handleRegister = async () => {
    setErr(""); setLoading(true);
    try {
      const res = await auth.register({ name: form.name, email: form.email, password: form.password, type: form.type, genre: form.genre });
      if (res.pendingApproval) { setSuccess("Application submitted! You'll be notified by email when your Label account is approved."); }
      else { onLogin(await auth.me()); }
    } catch (e) { setErr(e.message); } finally { setLoading(false); }
  };

  const types = [
    { k: "listener", i: "🎧", n: "Listener", d: "Discover & download music" },
    { k: "artist", i: "🎤", n: "Artist", d: "Upload & share your music" },
    { k: "label", i: "🏢", n: "Label", d: "Manage artists & promote" },
  ];

  return (
    <div className="auth-screen">
      <div className="auth-box">
        <div className="auth-logo">
          <img src="/logo.svg" alt="ZedHitUp" style={{ height: 64, width: "auto", margin: "0 auto", display: "block" }} />
        </div>
        <div className="auth-card">
          <div className="auth-tabs">
            <div className={`auth-tab ${tab==="login"?"active":""}`} onClick={() => { setTab("login"); setErr(""); setSuccess(""); }}>Sign In</div>
            <div className={`auth-tab ${tab==="register"?"active":""}`} onClick={() => { setTab("register"); setErr(""); setSuccess(""); }}>Create Account</div>
          </div>
          {err && <div className="alert alert-warning"><Icon n="info" size={14} />{err}</div>}
          {success && <div className="alert alert-success"><Icon n="check" size={14} />{success}</div>}

          {tab === "register" && <>
            <div className="form-group">
              <label className="form-label">Account Type</label>
              <div className="type-grid">
                {types.map(t => (
                  <div key={t.k} className={`type-card ${form.type===t.k?"selected":""}`} onClick={() => upd("type", t.k)}>
                    <div className="ti">{t.i}</div><div className="tn">{t.n}</div><div className="td">{t.d}</div>
                  </div>
                ))}
              </div>
              {form.type === "label" && <div className="alert alert-info" style={{ marginTop: 10, fontSize: 12 }}><Icon n="info" size={13} />Label accounts require admin email approval.</div>}
            </div>
            <div className="form-group"><label className="form-label">Display Name</label><input className="form-input" placeholder="Your name or artist name" value={form.name} onChange={e => upd("name", e.target.value)} /></div>
            {form.type === "artist" && <div className="form-group"><label className="form-label">Primary Genre</label><select className="form-input" value={form.genre} onChange={e => upd("genre", e.target.value)}>{GENRES.map(g => <option key={g}>{g}</option>)}</select></div>}
          </>}

          <div className="form-group"><label className="form-label">Email</label><input className="form-input" type="email" placeholder="you@example.com" value={form.email} onChange={e => upd("email", e.target.value)} onKeyDown={e => e.key==="Enter" && tab==="login" && handleLogin()} /></div>
          <div className="form-group"><label className="form-label">Password</label><input className="form-input" type="password" placeholder="••••••••" value={form.password} onChange={e => upd("password", e.target.value)} onKeyDown={e => e.key==="Enter" && (tab==="login"?handleLogin():handleRegister())} /></div>

          <button className="btn btn-primary w-full" style={{ justifyContent: "center" }} onClick={tab==="login"?handleLogin:handleRegister} disabled={loading}>
            {loading ? <><div className="spinner" style={{ width: 16, height: 16 }} />{tab==="login"?"Signing in...":"Creating..."}</> : (tab==="login"?"Sign In":"Create Account")}
          </button>

          {tab === "login" && (
            <div style={{ marginTop: 16, padding: 12, background: "var(--bg)", borderRadius: 8, fontSize: 12, color: "var(--muted)" }}>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>Demo Accounts (all passwords: demo)</div>
              {[["yomaps@zed.com","Artist"],["slapdee@zed.com","Artist"],["cactus@zed.com","Label"],["mwenya@zed.com","Listener"]].map(([e,t]) => (
                <div key={e} style={{ display:"flex",justifyContent:"space-between",padding:"3px 0",cursor:"pointer" }} onClick={() => { upd("email",e); upd("password","demo"); }}>
                  <span style={{ color: "var(--gold)" }}>{e}</span><span className={`badge badge-${t.toLowerCase()}`}>{t}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── MAIN APP ─── */
export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("home");
  const [profileId, setProfileId] = useState(null);
  const [currentSong, setCurrentSong] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [songQueue, setSongQueue] = useState([]);
  const [unread, setUnread] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth > 768);

  // Try auto-login from stored token
  useEffect(() => {
    if (!auth.hasToken()) { setLoading(false); return; }
    auth.me().then(u => { setCurrentUser(u); setUnread(u.unreadNotifs || 0); }).catch(() => auth.logout()).finally(() => setLoading(false));
  }, []);

  // Sync sidebar state with window size on resize
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth > 768) {
        // Restore sidebar on desktop if it was force-closed by mobile
      } else {
        setSidebarOpen(false); // always close on mobile resize
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const handleLogin = (user) => { setCurrentUser(user); setUnread(user.unreadNotifs || 0); setView("home"); };

  const handleLogout = () => { auth.logout(); setCurrentUser(null); setCurrentSong(null); setPlaying(false); };

  const handlePlay = (song, queue = []) => {
    setCurrentSong(song);
    setPlaying(true);
    if (queue.length > 0) setSongQueue(queue);
  };

  const handleProfileClick = (userId) => {
    setProfileId(userId);
    setView("profile");
  };

  const refreshUser = async () => {
    const u = await auth.me();
    setCurrentUser(u);
    setUnread(u.unreadNotifs || 0);
  };

  const songIdx = songQueue.findIndex(s => s.id === currentSong?.id);

  if (loading) return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", gap: 12, color: "var(--muted)" }}>
      <div className="spinner" /><span style={{ fontFamily: "var(--font-b)", fontSize: 20, color: "var(--gold)" }}>ZedHitUp</span>
    </div>
  );

  if (!currentUser) return <AuthScreen onLogin={handleLogin} />;

  const isMobile = window.innerWidth <= 768;
  const navItems = [
    { key: "home",          icon: "home",  label: "Home" },
    { key: "explore",       icon: "search",label: "Explore" },
    { key: "library",       icon: ["artist","label"].includes(currentUser.type) ? "music" : "heart", label: "Library" },
    { key: "profile",       icon: "user",  label: "My Profile" },
    { key: "notifications", icon: "bell",  label: "Notifications", badge: unread },
  ];

  const navClick = (key) => {
    setView(key);
    if (key !== "profile") setProfileId(null);
    // On mobile always close drawer after navigation
    if (isMobile) setSidebarOpen(false);
  };

  const sidebarClass = [
    "sidebar",
    !isMobile && !sidebarOpen ? "collapsed" : "",
    isMobile && sidebarOpen  ? "mobile-open" : "",
  ].filter(Boolean).join(" ");

  return (
    <div className="zhapp">

      {/* Mobile backdrop — tap to close */}
      {isMobile && sidebarOpen && (
        <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
      )}

      <div className={sidebarClass}>

        {/* Logo + collapse toggle */}
        <div className="sidebar-logo">
          <div className="sidebar-logo-text">
            <img src="/logo.svg" alt="ZedHitUp" style={{ height: 42, width: "auto", display: "block" }} />
          </div>
          {/* Desktop collapse button — hidden on mobile (topbar hamburger handles it) */}
          {!isMobile && (
            <div className="sidebar-toggle" onClick={() => setSidebarOpen(o => !o)} title={sidebarOpen ? "Collapse" : "Expand"}>
              <Icon n={sidebarOpen ? "chevL" : "chevR"} size={14} />
            </div>
          )}
        </div>

        {/* Nav items */}
        <nav className="sidebar-nav">
          {navItems.map(item => (
            <div
              key={item.key}
              className={`nav-item ${view === item.key ? "active" : ""}`}
              onClick={() => navClick(item.key)}
              title={!sidebarOpen && !isMobile ? item.label : ""}
              style={{ position: "relative" }}
            >
              <Icon n={item.icon} size={18} />
              <span className="nav-item-label">{item.label}</span>
              {(item.badge || 0) > 0 && <span className="nav-badge">{item.badge}</span>}
            </div>
          ))}
        </nav>

        {/* User strip */}
        <div className="sidebar-user" onClick={() => navClick("profile")}>
          <Av user={currentUser} size={32} />
          <div className="sidebar-user-info">
            <div style={{ fontSize: 13, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{currentUser.name}</div>
            <span className={`badge badge-${currentUser.type}`}>{currentUser.type}</span>
          </div>
          <button
            className="btn btn-ghost btn-icon"
            title="Sign out"
            onClick={e => { e.stopPropagation(); handleLogout(); }}
            style={{ flexShrink: 0 }}
          >
            <Icon n="logout" size={14} />
          </button>
        </div>
      </div>

      {/* Main area */}
      <div className="main" style={{ minWidth: 0 }}>
        <div className="topbar">
          {/* Hamburger — always visible, opens/closes sidebar */}
          <button
            className="icon-btn"
            style={{ flexShrink: 0 }}
            onClick={() => setSidebarOpen(o => !o)}
            title="Toggle menu"
          >
            <Icon n="menu" size={18} />
          </button>

          <div className="topbar-title">
            {{ home:"Home Feed", explore:"Explore Music", library:"My Library", profile:"Profile", notifications:"Notifications" }[view] || "ZedHitUp"}
          </div>

          <div className="icon-btn" onClick={() => { setView("notifications"); setProfileId(null); }}>
            <Icon n="bell" size={16} />
            {unread > 0 && <span className="notif-dot" />}
          </div>
          <div style={{ cursor: "pointer" }} onClick={() => { setView("profile"); setProfileId(null); }}>
            <Av user={currentUser} size={32} />
          </div>
        </div>

        {view === "home"          && <HomeFeed currentUser={currentUser} onPlay={s => handlePlay(s)} onProfileClick={handleProfileClick} />}
        {view === "explore"       && <ExploreView currentUser={currentUser} onPlay={s => handlePlay(s)} onProfileClick={handleProfileClick} />}
        {view === "library"       && <MyLibrary currentUser={currentUser} onPlay={s => handlePlay(s)} onRefreshUser={refreshUser} />}
        {view === "notifications" && <NotificationsView currentUser={currentUser} onUnreadChange={setUnread} />}

        {view === "profile" && (!profileId || profileId === currentUser.id) && (
          currentUser.type === "label"
            ? <LabelProfile labelUserId={currentUser.id} currentUser={currentUser} onPlay={handlePlay} onProfileClick={handleProfileClick} />
            : currentUser.type === "artist"
              ? <ArtistProfile artistId={currentUser.id} currentUser={currentUser} onPlay={handlePlay} />
              : (
                <div className="content">
                  <div className="profile-header">
                    <div className="profile-avatar" style={{ background: (currentUser.profile_color||"#C8A84B")+"22", color: currentUser.profile_color||"#C8A84B" }}>{currentUser.name?.charAt(0)}</div>
                    <div className="profile-info">
                      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                        <div className="profile-name">{currentUser.name}</div>
                        <span className="badge badge-listener">Listener</span>
                      </div>
                      <div className="profile-stats">
                        <div className="stat"><div className="stat-num">{currentUser.followingCount||0}</div><div className="stat-label">Following</div></div>
                      </div>
                    </div>
                  </div>
                </div>
              )
        )}

        {view === "profile" && profileId && profileId !== currentUser.id && (
          <ProfileRouter userId={profileId} currentUser={currentUser} onPlay={handlePlay} onProfileClick={handleProfileClick} />
        )}

        <MiniPlayer
          song={currentSong} playing={playing}
          onToggle={() => setPlaying(p => !p)}
          onPrev={() => { if (songIdx > 0) handlePlay(songQueue[songIdx - 1]); }}
          onNext={() => { if (songIdx < songQueue.length - 1) handlePlay(songQueue[songIdx + 1]); else setPlaying(false); }}
        />
      </div>
    </div>
  );
}

function ProfileRouter({ userId, currentUser, onPlay, onProfileClick }) {
  const { data: user, loading } = useApi(() => usersApi.get(userId), [userId]);
  if (loading) return <div className="loading-center"><div className="spinner" /></div>;
  if (!user) return <div className="content"><div style={{ color: "var(--muted)" }}>User not found.</div></div>;
  if (user.type === "label") return <LabelProfile labelUserId={userId} currentUser={currentUser} onPlay={onPlay} onProfileClick={onProfileClick} />;
  return <ArtistProfile artistId={userId} currentUser={currentUser} onPlay={onPlay} />;
}
