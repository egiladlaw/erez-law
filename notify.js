// notify.js — התראות ומענה אוטומטי: וואטסאפ (whatsapp-web.js) + מייל (nodemailer)
// הווטסאפ מתחבר לחשבון של ארז ע"י סריקת QR מהדשבורד. Session נשמר ב-.wwebjs_auth
// (על Render — נמחק בכל deploy ונדרשת סריקה מחדש).
const path = require('path');
const fs = require('fs');

let getDB = () => ({}), saveDB = () => {};
function init(opts) { getDB = opts.getDB; saveDB = opts.saveDB; }

// ---------- וואטסאפ ----------
let client = null;
let state = 'off';          // off | initializing | qr | ready | disconnected | error
let qrDataUrl = null;
let lastError = '';

async function start() {
  if (client) return;
  state = 'initializing'; qrDataUrl = null; lastError = '';
  try {
    // require עצל — חבילה כבדה, נטענת רק כשמפעילים
    const { Client, LocalAuth } = require('whatsapp-web.js');
    const qrcode = require('qrcode');
    client = new Client({
      authStrategy: new LocalAuth({ dataPath: path.join(__dirname, '.wwebjs_auth') }),
      puppeteer: {
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
               '--disable-gpu', '--no-zygote', '--disable-extensions']
      }
    });
    client.on('qr', async qr => { state = 'qr'; try { qrDataUrl = await qrcode.toDataURL(qr, { width: 280 }); } catch (e) {} });
    client.on('ready', () => { state = 'ready'; qrDataUrl = null; console.log('WA ready'); });
    client.on('auth_failure', m => { state = 'error'; lastError = 'auth_failure: ' + m; });
    client.on('disconnected', async r => {
      state = 'disconnected'; lastError = String(r);
      try { await client.destroy(); } catch (e) {}
      client = null;
    });
    await client.initialize();
  } catch (e) {
    state = 'error'; lastError = e.message;
    try { if (client) await client.destroy(); } catch (_) {}
    client = null;
    console.error('WA init failed:', e.message);
  }
}

async function stop(reset = false) {
  try { if (client) await client.destroy(); } catch (e) {}
  client = null; state = 'off'; qrDataUrl = null;
  if (reset) { // ניתוק מלא — מחיקת ה-session, יידרש QR חדש
    try { fs.rmSync(path.join(__dirname, '.wwebjs_auth'), { recursive: true, force: true }); } catch (e) {}
  }
}

function status() { return { state, qr: qrDataUrl, error: lastError }; }

// 0501234567 → 972501234567@c.us
function toChatId(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (!d) return null;
  if (d.startsWith('0')) d = '972' + d.slice(1);
  if (!d.startsWith('972') && d.length <= 10) d = '972' + d;
  return d + '@c.us';
}

async function sendWA(phone, text) {
  if (state !== 'ready' || !client) return { ok: false, reason: 'wa-not-ready' };
  const id = toChatId(phone);
  if (!id) return { ok: false, reason: 'bad-number' };
  try { await client.sendMessage(id, text); return { ok: true }; }
  catch (e) { return { ok: false, reason: e.message }; }
}

// ---------- מייל ----------
let transporter = null;
function mailer() {
  if (transporter) return transporter;
  const user = process.env.SMTP_USER, pass = process.env.SMTP_PASS;
  if (!user || !pass) return null;
  const nodemailer = require('nodemailer');
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: (process.env.SMTP_PORT || '465') === '465',
    auth: { user, pass }
  });
  return transporter;
}

async function sendMail(to, subject, text) {
  const t = mailer();
  if (!t || !to) return { ok: false, reason: 'mail-not-configured' };
  try {
    await t.sendMail({ from: `"משרד עו\"ד ארז גלעד" <${process.env.SMTP_USER}>`, to, subject, text });
    return { ok: true };
  } catch (e) { return { ok: false, reason: e.message }; }
}

// ---------- לוגיקת ליד חדש ----------
function fillTemplate(tpl, lead) {
  return String(tpl || '')
    .replace(/\{שם\}/g, lead.name)
    .replace(/\{נושא\}/g, lead.topic || 'פנייתך');
}

async function onNewLead(lead) {
  const db = getDB();
  const n = (db.content && db.content.notify) || {};
  const log = [];

  // 1) התראה לארז — וואטסאפ
  if (n.notifyErezWa !== false && n.erezWhatsapp) {
    const txt = `🔔 *ליד חדש מהאתר!*\n\n👤 ${lead.name}\n📞 ${lead.phone}` +
      (lead.email ? `\n✉️ ${lead.email}` : '') +
      `\n📋 ${lead.topic}` +
      (lead.message ? `\n💬 "${lead.message}"` : '') +
      (lead.source ? `\n📊 מקור: ${lead.source}` : '') +
      `\n\nחזרו אליו מהר — מי שחוזר ראשון לוקח את התיק 💪`;
    const r = await sendWA(n.erezWhatsapp, txt);
    log.push('erez-wa:' + (r.ok ? 'ok' : r.reason));
  }

  // 2) התראה לארז — מייל (גיבוי אם הווטסאפ לא מחובר)
  if (n.notifyErezEmail !== false && n.notifyEmail) {
    const r = await sendMail(n.notifyEmail, `ליד חדש: ${lead.name} — ${lead.topic}`,
      `ליד חדש מהאתר:\n\nשם: ${lead.name}\nטלפון: ${lead.phone}\nאימייל: ${lead.email || '-'}\nנושא: ${lead.topic}\nהודעה: ${lead.message || '-'}\nמקור: ${lead.source || '-'}\nזמן: ${new Date(lead.at).toLocaleString('he-IL')}`);
    log.push('erez-mail:' + (r.ok ? 'ok' : r.reason));
  }

  // 3) מענה אוטומטי ללקוח — מייל (מיידי, אם השאיר אימייל)
  const tpl = (n.templates && (n.templates[lead.topic] || n.templates.default)) || '';
  if (n.autoReplyEmail !== false && lead.email && tpl) {
    const r = await sendMail(lead.email, n.emailSubject || 'פנייתך התקבלה — משרד עו"ד ארז גלעד', fillTemplate(tpl, lead));
    lead.emailSent = r.ok;
    log.push('lead-mail:' + (r.ok ? 'ok' : r.reason));
  }

  // 4) מענה אוטומטי ללקוח — וואטסאפ, בהשהיה אנושית (25–85 שניות)
  //    הודעה אחת בלבד פר ליד — מענה לפנייה יזומה שלו, לא ספאם.
  if (n.autoReplyWa !== false && tpl) {
    const delay = 25000 + Math.floor(Math.random() * 60000);
    setTimeout(async () => {
      const r = await sendWA(lead.phone, fillTemplate(tpl, lead));
      const cur = getDB();
      const l = (cur.leads || []).find(x => x.id === lead.id);
      if (l) { l.waSent = r.ok; l.notifyLog = (l.notifyLog || '') + ' lead-wa:' + (r.ok ? 'ok' : r.reason); saveDB(); }
    }, delay);
    log.push('lead-wa:scheduled');
  }

  lead.notifyLog = log.join(' ');
  saveDB();
}

async function test() {
  const db = getDB();
  const n = (db.content && db.content.notify) || {};
  const out = {};
  if (n.erezWhatsapp) out.wa = await sendWA(n.erezWhatsapp, '✅ הודעת בדיקה ממערכת האתר — החיבור עובד!');
  if (n.notifyEmail) out.mail = await sendMail(n.notifyEmail, 'בדיקת מערכת האתר', 'הודעת בדיקה — חיבור המייל עובד.');
  return out;
}

module.exports = { init, start, stop, status, onNewLead, test, sendWA, sendMail };
