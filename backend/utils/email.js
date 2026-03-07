// utils/email.js
const nodemailer = require("nodemailer");

let transporter;

function getTransport() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return transporter;
}

const FROM = process.env.EMAIL_FROM || "ZedHitUp <noreply@zedhitup.netlify.app>";
const ADMIN = process.env.ADMIN_EMAIL || "zedhitup.zm@gmail.com";
const SITE = process.env.SITE_URL || "https://zedhitup.netlify.app";

async function sendEmail(to, subject, html) {
  if (!process.env.SMTP_USER) {
    console.log(`[EMAIL SKIPPED — no SMTP] To: ${to} | Subject: ${subject}`);
    return;
  }
  await getTransport().sendMail({ from: FROM, to, subject, html });
}

// ─── EMAIL TEMPLATES ────────────────────────────────────────────────────────────
const base = (body) => `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>
  body { font-family: 'Segoe UI', sans-serif; background: #08080A; color: #F0EFE8; margin: 0; padding: 0; }
  .wrap { max-width: 520px; margin: 40px auto; background: #111114; border: 1px solid #2A2A30; border-radius: 16px; overflow: hidden; }
  .header { background: #18181C; padding: 28px 32px; border-bottom: 1px solid #2A2A30; }
  .logo { font-size: 28px; font-weight: 700; color: #C8A84B; letter-spacing: .5px; }
  .tagline { font-size: 11px; color: #7A7A85; letter-spacing: 2px; text-transform: uppercase; margin-top: 4px; }
  .body { padding: 28px 32px; }
  .body p { line-height: 1.7; color: rgba(240,239,232,.85); }
  .btn { display: inline-block; background: #C8A84B; color: #000; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 16px 0; }
  .footer { padding: 16px 32px; border-top: 1px solid #2A2A30; font-size: 11px; color: #4A4A55; }
</style></head>
<body><div class="wrap">
  <div class="header"><div class="logo">ZedHitUp</div><div class="tagline">Zambia's Music Platform</div></div>
  <div class="body">${body}</div>
  <div class="footer">© ${new Date().getFullYear()} ZedHitUp &nbsp;·&nbsp; <a href="${SITE}" style="color:#C8A84B;">zedhitup.zm</a></div>
</div></body></html>
`;

async function sendWelcomeEmail({ name, email, type }) {
  const typeLabel = { listener: "Listener", artist: "Artist", label: "Label" }[type] || type;
  await sendEmail(email, "Welcome to ZedHitUp! 🎵", base(`
    <p>Yoh <strong>${name}</strong>,</p>
    <p>Welcome to <strong>ZedHitUp</strong> — Zambia's home for music! Your <strong>${typeLabel}</strong> account is now active.</p>
    ${type === "artist" ? "<p>Start uploading your music and build your fanbase. The stage is yours! 🎤</p>" : ""}
    ${type === "listener" ? "<p>Discover and download the latest Zambian hits. Follow your favourite artists! 🎧</p>" : ""}
    <a href="${SITE}" class="btn">Go to ZedHitUp →</a>
  `));
}

async function sendLabelApprovalRequest({ id, name, email }) {
  await sendEmail(ADMIN, `[ZedHitUp] Label Account Request: ${name}`, base(`
    <p>A new Label account registration requires your approval:</p>
    <p><strong>Name:</strong> ${name}<br>
    <strong>Email:</strong> ${email}<br>
    <strong>User ID:</strong> ${id}</p>
    <p>Please verify this is a legitimate music producer or record label, then click Approve:</p>
    <a href="${SITE}/api/auth/approve-label/${id}" class="btn">Approve Label Account</a>
    <p style="font-size:12px;color:#7A7A85;">Or visit your admin panel to manage pending accounts.</p>
  `));

  // Also notify the applicant
  await sendEmail(email, "ZedHitUp Label Application Received", base(`
    <p>Hi <strong>${name}</strong>,</p>
    <p>Thank you for applying for a <strong>Label account</strong> on ZedHitUp.</p>
    <p>Our team will review your application and get back to you within <strong>1–2 business days</strong>. You'll receive an email once your account is approved.</p>
    <p>In the meantime, feel free to browse ZedHitUp as a guest.</p>
  `));
}

async function sendInactivityReminder({ name, email, daysSinceActivity }) {
  await sendEmail(email, "⚠️ ZedHitUp: Keep Your Account Active", base(`
    <p>Hi <strong>${name}</strong>,</p>
    <p>It's been <strong>${daysSinceActivity} days</strong> since you last uploaded content on ZedHitUp.</p>
    <p>To keep your account active, please upload at least one <strong>song, video clip, or post</strong> within the next 7 days.</p>
    <p>Accounts inactive for more than 37 days without any content may be temporarily suspended.</p>
    <a href="${SITE}" class="btn">Upload Content Now →</a>
  `));
}

module.exports = { sendWelcomeEmail, sendLabelApprovalRequest, sendInactivityReminder };
