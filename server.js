// server.js — אתר עו"ד ונוטריון ארז גלעד
// Node/Express, flat structure, db.json + גיבוי GitHub אופציונלי (env)
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const sharp = require('sharp');
const backup = require('./github-backup');
const notify = require('./notify');

const PORT = process.env.PORT || 3000;
const ADMIN_USER = process.env.ADMIN_USER || 'erez';
const ADMIN_PASS = process.env.ADMIN_PASS || 'change-me-now'; // ⚠️ להגדיר ב-Render env!
const DB_FILE = path.join(__dirname, 'db.json');

const app = express();
app.set('trust proxy', 1); // Render proxy — req.ip אמין ולא ניתן לזיוף ע"י הלקוח
app.use(express.json({ limit: '200kb' })); // אין העברת base64 ב-JSON — תמונות עוברות ב-multer

// ---------- DB ----------
let db = null;

function defaultDB() {
  return {
    content: {
      hero: {
        title: 'נפגעתם? מגיע לכם *פיצוי* — ואנחנו נשיג אותו',
        subtitle: 'מעל 25 שנות ניסיון בתביעות נזקי גוף, תאונות דרכים ועבודה, ביטוח לאומי ונכות',
        cta: 'לבדיקת זכאות ללא עלות וללא התחייבות'
      },
      about: {
        title: 'עו"ד ארז גלעד — 25+ שנים לצד הנפגעים',
        text: 'משרד עו"ד ונוטריון ארז גלעד מתמחה מזה למעלה מ-25 שנה בתביעות נזקי גוף: תאונות דרכים, תאונות עבודה, נכות כללית, פנסיה ואי כושר, תביעות מול הביטוח הלאומי, חברות הביטוח ומשרד הביטחון. אנו מאמינים שמאחורי כל תיק עומד אדם שנפגע — ומגיע לו ליווי אישי, זמין ועיקש עד למיצוי מלוא הזכויות. המשרד פועל משני סניפים, באשדוד ובגדרה, ומייצג לקוחות מכל הארץ.'
      },
      contact: {
        phone: '072-2203334',
        mobile: '050-7641200',
        whatsapp: '972507641200',
        email: 'erezgiladlaw@gmail.com',
        fax: '072-2449777',
        office1: 'האורגים 35, אשדוד',
        office2: 'הבילויים 24, גדרה',
        hours: 'א׳–ה׳ 9:00–18:00'
      },
      areas: [
        { id: 'a1', icon: '🚗', title: 'תאונות דרכים', text: 'ייצוג נפגעי תאונות דרכים — נהגים, נוסעים, הולכי רגל ורוכבים — מול חברות הביטוח, עד לפיצוי המלא.' },
        { id: 'a2', icon: '🏗️', title: 'תאונות עבודה', text: 'הכרה בפגיעה בעבודה, דמי פגיעה, קצבאות נכות מעבודה ומענקים — מול הביטוח הלאומי והמעסיק.' },
        { id: 'a3', icon: '🏛️', title: 'ביטוח לאומי ונכות כללית', text: 'תביעות נכות כללית, ועדות רפואיות, ערעורים והשגות — כולל קצבאות לצמיתות ופטור ממס הכנסה.' },
        { id: 'a4', icon: '🩹', title: 'נזקי גוף ותביעות ביטוח', text: 'תאונות תלמידים, תאונות ספורט, נפילות ופציעות — וכן תביעות אובדן כושר עבודה, פנסיה ואי כושר.' },
        { id: 'a5', icon: '🎖️', title: 'משרד הביטחון', text: 'ייצוג נכי צה"ל ומשרתי כוחות הביטחון בתביעות הכרה, החמרה וזכויות מול אגף השיקום.' },
        { id: 'a6', icon: '📜', title: 'שירותי נוטריון', text: 'אימות חתימות, תרגומים נוטריוניים, ייפוי כוח מתמשך ואישורים נוטריוניים לכל מטרה.' }
      ],
      results: [
        { id: 'r1', amount: '300,000 ₪', text: 'פיצוי לתלמיד שנפגע בשיעור ספורט' },
        { id: 'r2', amount: '238,000 ₪', text: 'ללקוח שנפצע במשחק כדורגל' },
        { id: 'r3', amount: '142,115 ₪', text: 'מענק חד-פעמי לחקלאי בן 65 שנפגע בברך — בנוסף לפיצויים' },
        { id: 'r4', amount: '135,000 ₪', text: 'פיצוי לרוכב אופניים חשמליים בן 58 שנפגע בכביש' },
        { id: 'r5', amount: 'קצבה לצמיתות', text: 'לשפית שחלתה בפיברומיאלגיה — קצבת נכות חודשית לכל החיים' },
        { id: 'r6', amount: '44,000 ₪ + קצבה', text: 'פיצוי רטרואקטיבי וקצבה חודשית לצמיתות לעובדת משק בית' }
      ],
      faq: [
        { id: 'f1', q: 'כמה עולה בדיקת הזכאות?', a: 'בדיקת הזכאות והפגישה הראשונה — ללא עלות וללא התחייבות. נבחן את המקרה, נסביר בשפה פשוטה מה מגיע לכם, ונציג מראש הצעת שכר טרחה שקופה.' },
        { id: 'f2', q: 'נפגעתי בעבודה — מה עליי לעשות?', a: 'קודם כל לתעד: לפנות לקבלת טיפול רפואי ולוודא שנרשם שמדובר בפגיעה בעבודה, לשמור כל מסמך, ולדווח למעסיק. ככל שפונים מוקדם יותר לליווי משפטי — כך קל יותר למצות את מלוא הזכויות מול הביטוח הלאומי.' },
        { id: 'f3', q: 'הביטוח הלאומי דחה את התביעה שלי. זה סוף הדרך?', a: 'ממש לא. על החלטות הביטוח הלאומי וקביעות ועדות רפואיות ניתן להגיש ערר ולערער — ובמקרים רבים ההחלטה משתנה. חשוב לשים לב למועדים: לרוב עומדים לרשותכם 60–90 יום בלבד, ולכן כדאי לפנות אלינו מיד עם קבלת ההחלטה.' },
        { id: 'f4', q: 'האם אתם מקבלים לקוחות מחוץ לאשדוד וגדרה?', a: 'בהחלט. המשרד מייצג לקוחות מכל הארץ, וחלק גדול מהתהליך ניתן לבצע מרחוק — בטלפון, בווטסאפ ובשיחות וידאו.' }
      ],
      seo: {
        title: 'ארז גלעד — משרד עו"ד ונוטריון | תאונות דרכים, תאונות עבודה, ביטוח לאומי | אשדוד · גדרה',
        description: 'עו"ד ארז גלעד — מעל 25 שנות ניסיון בתביעות נזקי גוף: תאונות דרכים ועבודה, נכות כללית, ביטוח לאומי, פנסיה ואי כושר ומשרד הביטחון. סניפים באשדוד ובגדרה. בדיקת זכאות ללא עלות.'
      },
      marketing: {
        siteUrl: '',              // הדומיין הסופי, למשל https://erezgilad.co.il — למלא בדשבורד אחרי חיבור הדומיין
        gaId: '',                 // Google Analytics 4, פורמט G-XXXXXXX
        fbPixelId: '',            // Facebook Pixel, מספר
        googleVerification: '',   // קוד אימות Google Search Console
        facebookUrl: 'https://www.facebook.com/profile.php?id=100093358660383',
        googleMapsUrl: ''
      },
      notify: {
        erezWhatsapp: '0507641200',       // לאן נשלחת ההתראה על ליד חדש
        notifyErezWa: true,
        notifyEmail: 'erezgiladlaw@gmail.com',
        notifyErezEmail: true,
        autoReplyWa: true,                // מענה אוטומטי ללקוח בווטסאפ (הודעה אחת, בהשהיה)
        autoReplyEmail: true,             // מענה אוטומטי ללקוח במייל (אם השאיר)
        emailSubject: 'פנייתך התקבלה — משרד עו"ד ונוטריון ארז גלעד',
        templates: {
          default: 'שלום {שם}, כאן משרד עו"ד ונוטריון ארז גלעד. 👋\n\nפנייתך בנושא {נושא} התקבלה אצלנו ונחזור אליך טלפונית בהקדם (לרוב תוך יום עסקים).\n\nבינתיים, אם יש ברשותך מסמכים רלוונטיים (מסמכים רפואיים, התכתבויות, אישורים) — כדאי לרכז אותם, זה יזרז את הטיפול.\n\nבברכה,\nמשרד עו"ד ארז גלעד | אשדוד · גדרה\n📞 072-2203334',
          'תאונת דרכים': 'שלום {שם}, כאן משרד עו"ד ונוטריון ארז גלעד. 👋\n\nפנייתך בנושא תאונת דרכים התקבלה ונחזור אליך בהקדם.\n\nכדי שנוכל לעזור לך למצות את מלוא הזכויות, כדאי להתחיל לרכז:\n📄 אישור משטרה על התאונה (אם הוגשה תלונה)\n📄 פרטי הביטוח של הרכבים המעורבים\n📄 כל מסמך רפואי — מחדר מיון, קופ"ח, מומחים\n📄 תמונות מזירת התאונה ומהנזק (אם יש)\n\nחשוב: כל טיפול רפואי — לתעד. הרישום הרפואי הוא הראיה החזקה ביותר.\n\nבברכה,\nמשרד עו"ד ארז גלעד | 📞 072-2203334',
          'תאונת עבודה': 'שלום {שם}, כאן משרד עו"ד ונוטריון ארז גלעד. 👋\n\nפנייתך בנושא תאונת עבודה התקבלה ונחזור אליך בהקדם.\n\nמסמכים שכדאי להתחיל לרכז:\n📄 טופס בל/250 מהמעסיק (הפניה לטיפול רפואי לנפגע עבודה)\n📄 סיכומי טיפול רפואי — חשוב שיהיה רשום שמדובר בפגיעה בעבודה\n📄 תלושי שכר של 6 החודשים האחרונים\n📄 אישורי מחלה\n\nשים לב למועדים — תביעה לביטוח הלאומי מוגשת בתוך 12 חודשים, וכמה שיותר מוקדם יותר טוב.\n\nבברכה,\nמשרד עו"ד ארז גלעד | 📞 072-2203334',
          'ביטוח לאומי / נכות': 'שלום {שם}, כאן משרד עו"ד ונוטריון ארז גלעד. 👋\n\nפנייתך בנושא ביטוח לאומי / נכות התקבלה ונחזור אליך בהקדם.\n\nכדאי להכין:\n📄 כל המסמכים הרפואיים העדכניים (סיכומי מומחים, בדיקות)\n📄 החלטות קודמות של הביטוח הלאומי (אם היו)\n📄 פרוטוקול ועדה רפואית (אם עברת)\n\nחשוב לדעת: אם קיבלת החלטה שלילית או אחוזי נכות נמוכים — לרוב יש 60–90 יום בלבד לערור, אז אל תחכה.\n\nבברכה,\nמשרד עו"ד ארז גלעד | 📞 072-2203334',
          'נזקי גוף אחר': 'שלום {שם}, כאן משרד עו"ד ונוטריון ארז גלעד. 👋\n\nפנייתך בנושא נזקי גוף התקבלה ונחזור אליך בהקדם.\n\nכדאי לרכז:\n📄 מסמכים רפואיים מכל הטיפולים\n📄 תיעוד של מקום/נסיבות הפגיעה (תמונות, עדים)\n📄 קבלות על הוצאות רפואיות ונסיעות\n\nבברכה,\nמשרד עו"ד ארז גלעד | 📞 072-2203334',
          'משרד הביטחון': 'שלום {שם}, כאן משרד עו"ד ונוטריון ארז גלעד. 👋\n\nפנייתך בנושא משרד הביטחון התקבלה ונחזור אליך בהקדם.\n\nכדאי להכין:\n📄 מסמכים רפואיים מתקופת השירות ואחריה\n📄 החלטות קודמות של אגף השיקום (אם היו)\n📄 תיעוד אירוע הפגיעה (דוחות, עדויות)\n\nבברכה,\nמשרד עו"ד ארז גלעד | 📞 072-2203334',
          'שירותי נוטריון': 'שלום {שם}, כאן משרד עו"ד ונוטריון ארז גלעד. 👋\n\nפנייתך בנושא שירותי נוטריון התקבלה ונחזור אליך בהקדם לתיאום.\n\nלידיעתך — לרוב השירותים הנוטריוניים יש להגיע עם תעודת זהות בתוקף, ועם המסמך המקורי הרלוונטי.\n\nסניפים: האורגים 35 אשדוד · הבילויים 24 גדרה\n\nבברכה,\nמשרד עו"ד ארז גלעד | 📞 072-2203334'
        }
      }
    },
    images: { hero: '', about: '', share: '' },   // dataURI מהדשבורד; share = תמונת שיתוף לווטסאפ/פייסבוק (JPEG 1200x630)
    articles: [
      {
        id: 'art-demo',
        title: 'נפגעתם בתאונת עבודה? 5 הצעדים הראשונים שיקבעו את גובה הפיצוי',
        summary: 'מה שתעשו בימים הראשונים אחרי הפגיעה משפיע ישירות על ההכרה בתביעה ועל גובה הקצבה. המדריך המלא.',
        body: 'נפגעתם במהלך העבודה או בדרך אליה? אלה הצעדים החשובים:\n\n1. פנו מיד לטיפול רפואי — וודאו שברישום הרפואי נכתב במפורש שמדובר בפגיעה בעבודה. הרישום הראשוני הוא הראיה החזקה ביותר.\n\n2. דווחו למעסיק בהקדם ובקשו טופס בל/250 (הפניה לטיפול רפואי לנפגע עבודה).\n\n3. שמרו הכל — סיכומי ביקור, צילומים, אישורי מחלה, קבלות על הוצאות. כל מסמך יכול להיות שווה כסף בהמשך.\n\n4. אל תמהרו לחתום על מסמכים מחברת הביטוח או מהמעסיק לפני ייעוץ משפטי.\n\n5. שימו לב למועדים — תביעה לדמי פגיעה מוגשת לביטוח הלאומי בתוך 12 חודשים, אך ככל שמגישים מוקדם יותר כך טוב יותר.\n\nחשוב לדעת: גם אם הביטוח הלאומי דחה את התביעה או קבע אחוזי נכות נמוכים — ניתן לערור, ובמקרים רבים התוצאה משתנה משמעותית.\n\n(מאמר זה הינו מידע כללי בלבד ואינו מהווה ייעוץ משפטי. לבדיקת המקרה שלכם — צרו קשר.)',
        date: new Date().toISOString().slice(0, 10),
        published: true
      }
    ],
    leads: [],
    updatedAt: new Date().toISOString()
  };
}

async function loadDB() {
  try {
    const remote = await backup.pull();
    if (remote) { db = JSON.parse(remote); console.log('DB loaded from GitHub backup'); return; }
  } catch (e) { console.error('backup pull failed:', e.message); }
  if (fs.existsSync(DB_FILE)) {
    try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); console.log('DB loaded from disk'); return; }
    catch (e) { console.error('db.json corrupt, starting fresh'); }
  }
  db = defaultDB();
  saveDB();
  console.log('DB initialized with defaults');
}

function saveDB() {
  db.updatedAt = new Date().toISOString();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
  backup.schedulePush(db);
}

// ---------- Auth (in-memory sessions, מתאפס ב-deploy — מוסכמה מוכרת) ----------
const sessions = new Map(); // token -> { user, ts }
function makeToken() { return 't_' + crypto.randomBytes(24).toString('hex'); }
const SESSION_TTL = 12 * 60 * 60 * 1000; // 12 שעות
function auth(req, res, next) {
  const t = req.headers['x-admin-token'];
  const s = t && sessions.get(t);
  if (s && Date.now() - s.ts < SESSION_TTL) return next();
  if (s) sessions.delete(t);
  res.status(401).json({ error: 'לא מחובר' });
}
setInterval(() => { const now = Date.now(); for (const [t, s] of sessions) if (now - s.ts > SESSION_TTL) sessions.delete(t); }, 30 * 60_000).unref();

// ---------- Rate limiting (in-memory, ללא תלויות) ----------
const buckets = new Map(); // key -> { count, resetAt }
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || now > b.resetAt) { b = { count: 0, resetAt: now + windowMs }; buckets.set(key, b); }
  b.count++;
  return b.count <= max;
}
setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (now > b.resetAt) buckets.delete(k); }, 60_000).unref();

function clientIP(req) {
  return req.ip || req.socket.remoteAddress || '?';
}

// ---------- דפים + SEO ----------
const send = f => (req, res) => res.sendFile(path.join(__dirname, f));
const escAttr = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function siteURL(req) {
  const m = (db.content.marketing || {});
  const u = (m.siteUrl || '').trim().replace(/\/+$/, '');
  return /^https?:\/\/[\w.-]+$/.test(u) ? u : `https://${req.headers.host}`;
}

// בניית תגי head: canonical, Open Graph, אנליטיקס, אימות, JSON-LD
function headExtra(req, { title, desc, path: p = '/', type = 'website', jsonld = [] }) {
  const m = db.content.marketing || {};
  const base = siteURL(req);
  const url = base + p;
  const hasImg = db.images.share || db.images.hero;
  const out = [];
  out.push(`<link rel="canonical" href="${escAttr(url)}">`);
  // Open Graph — התצוגה בווטסאפ/פייסבוק
  out.push(`<meta property="og:type" content="${type}">`);
  out.push(`<meta property="og:locale" content="he_IL">`);
  out.push(`<meta property="og:site_name" content="ארז גלעד — משרד עו&quot;ד ונוטריון">`);
  out.push(`<meta property="og:title" content="${escAttr(title)}">`);
  out.push(`<meta property="og:description" content="${escAttr(desc)}">`);
  out.push(`<meta property="og:url" content="${escAttr(url)}">`);
  if (hasImg) {
    out.push(`<meta property="og:image" content="${escAttr(base + '/og-image.jpg')}">`);
    out.push(`<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`);
    out.push(`<meta name="twitter:card" content="summary_large_image">`);
  }
  // Google Search Console
  if (/^[\w-]{10,100}$/.test(m.googleVerification || ''))
    out.push(`<meta name="google-site-verification" content="${m.googleVerification}">`);
  // Google Analytics 4 (רק אם המזהה בפורמט תקין — מונע הזרקת סקריפט)
  if (/^G-[A-Z0-9]{4,20}$/i.test(m.gaId || '')) {
    out.push(`<script async src="https://www.googletagmanager.com/gtag/js?id=${m.gaId}"></script>`);
    out.push(`<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${m.gaId}');</script>`);
  }
  // Facebook Pixel
  if (/^\d{5,20}$/.test(m.fbPixelId || '')) {
    out.push(`<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${m.fbPixelId}');fbq('track','PageView');</script>`);
  }
  for (const ld of jsonld) out.push(`<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`);
  return out.join('\n');
}

function legalServiceLD(req) {
  const ct = db.content.contact || {}, m = db.content.marketing || {};
  const ld = {
    '@context': 'https://schema.org', '@type': 'LegalService',
    name: 'ארז גלעד — משרד עו"ד ונוטריון',
    url: siteURL(req),
    telephone: ct.phone || undefined, email: ct.email || undefined,
    address: [
      { '@type': 'PostalAddress', streetAddress: 'האורגים 35', addressLocality: 'אשדוד', addressCountry: 'IL' },
      { '@type': 'PostalAddress', streetAddress: 'הבילויים 24', addressLocality: 'גדרה', addressCountry: 'IL' }
    ],
    areaServed: 'ישראל',
    knowsAbout: (db.content.areas || []).map(a => a.title)
  };
  const same = [m.facebookUrl, m.googleMapsUrl].filter(Boolean);
  if (same.length) ld.sameAs = same;
  return ld;
}

function faqLD() {
  const faq = db.content.faq || [];
  if (!faq.length) return null;
  return {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a } }))
  };
}

function renderPage(file, vars, res) {
  let html = fs.readFileSync(path.join(__dirname, file), 'utf8');
  for (const [k, v] of Object.entries(vars)) html = html.split('{{' + k + '}}').join(v);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(html);
}

// הפניה ל-https (מאחורי proxy של Render)
app.use((req, res, next) => {
  if (req.headers['x-forwarded-proto'] === 'http')
    return res.redirect(301, 'https://' + req.headers.host + req.url);
  next();
});

app.get('/', (req, res) => {
  const seo = db.content.seo || {};
  const jsonld = [legalServiceLD(req)];
  const f = faqLD(); if (f) jsonld.push(f);
  renderPage('index.html', {
    SEO_TITLE: escAttr(seo.title || 'ארז גלעד — משרד עו"ד ונוטריון'),
    SEO_DESC: escAttr(seo.description || ''),
    HEAD_EXTRA: headExtra(req, { title: seo.title, desc: seo.description, path: '/', jsonld })
  }, res);
});

app.get('/admin', send('admin.html'));

app.get('/article/:id', (req, res) => {
  const a = db.articles.find(x => x.id === req.params.id && x.published);
  const title = a ? `${a.title} — ארז גלעד עו"ד ונוטריון` : 'הכתבה לא נמצאה';
  const desc = a ? (a.summary || '') : '';
  const jsonld = a ? [{
    '@context': 'https://schema.org', '@type': 'Article',
    headline: a.title, description: a.summary, datePublished: a.date, inLanguage: 'he',
    author: { '@type': 'Person', name: 'עו"ד ארז גלעד' },
    mainEntityOfPage: siteURL(req) + '/article/' + a.id
  }] : [];
  renderPage('article.html', {
    SEO_TITLE: escAttr(title), SEO_DESC: escAttr(desc),
    HEAD_EXTRA: headExtra(req, { title, desc, path: '/article/' + req.params.id, type: 'article', jsonld })
  }, res);
});

app.get('/accessibility', send('accessibility.html'));

// תמונת השיתוף לווטסאפ/פייסבוק
app.get('/og-image.jpg', (req, res) => {
  const d = db.images.share || db.images.hero;
  if (!d) return res.status(404).end();
  const m = String(d).match(/^data:image\/(\w+);base64,(.+)$/);
  if (!m) return res.status(404).end();
  res.setHeader('Content-Type', 'image/' + m[1]);
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(Buffer.from(m[2], 'base64'));
});

// מפת אתר לגוגל — נבנית אוטומטית מהכתבות
app.get('/sitemap.xml', (req, res) => {
  const base = siteURL(req);
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: base + '/', pr: '1.0', lm: today },
    { loc: base + '/accessibility', pr: '0.3', lm: today },
    ...db.articles.filter(a => a.published).map(a => ({ loc: base + '/article/' + a.id, pr: '0.7', lm: a.date }))
  ];
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u => `  <url><loc>${escAttr(u.loc)}</loc><lastmod>${u.lm}</lastmod><priority>${u.pr}</priority></url>`).join('\n') +
    '\n</urlset>';
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.send(xml);
});

app.get('/robots.txt', (req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(`User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${siteURL(req)}/sitemap.xml\n`);
});

// חסימת קבצי מקור מהורדה
app.get(['/server.js', '/package.json', '/package-lock.json', '/db.json', '/github-backup.js', '/notify.js', '/render.yaml', '/README.md'],
  (req, res) => res.status(404).end());
app.use(express.static(__dirname, { index: false, dotfiles: 'ignore' }));

// ---------- API ציבורי ----------
app.get('/api/content', (req, res) => {
  const { content, images, articles } = db;
  res.json({
    content, images,
    articles: articles.filter(a => a.published)
      .map(({ id, title, summary, date }) => ({ id, title, summary, date }))
  });
});

app.get('/api/article/:id', (req, res) => {
  const a = db.articles.find(x => x.id === req.params.id && x.published);
  if (!a) return res.status(404).json({ error: 'הכתבה לא נמצאה' });
  res.json({ article: a, contact: db.content.contact, seo: db.content.seo });
});

app.post('/api/lead', (req, res) => {
  const ip = clientIP(req);
  if (!rateLimit('lead:' + ip, 5, 10 * 60_000)) return res.status(429).json({ error: 'יותר מדי בקשות, נסו שוב מאוחר יותר' });
  const { name, phone, topic, message, website, source, email } = req.body || {};
  if (website) return res.json({ ok: true }); // honeypot — בוטים ממלאים, בני אדם לא רואים
  const cleanName = String(name || '').trim().slice(0, 80);
  const cleanPhone = String(phone || '').replace(/[^\d+\-\s]/g, '').trim().slice(0, 20);
  if (cleanName.length < 2 || cleanPhone.replace(/\D/g, '').length < 8)
    return res.status(400).json({ error: 'נא למלא שם וטלפון תקינים' });
  db.leads.unshift({
    id: 'l_' + crypto.randomBytes(6).toString('hex'),
    name: cleanName, phone: cleanPhone,
    topic: String(topic || '').slice(0, 60),
    message: String(message || '').slice(0, 500),
    source: String(source || '').slice(0, 160),
    email: /^[^\s@]{1,64}@[^\s@]{2,190}$/.test(String(email || '').trim()) ? String(email).trim() : '',
    at: new Date().toISOString(), status: 'new', ip
  });
  const newLead = db.leads[0];
  if (db.leads.length > 2000) db.leads.length = 2000;
  saveDB();
  res.json({ ok: true });
  setImmediate(() => notify.onNewLead(newLead).catch(e => console.error('notify:', e.message)));
});

// ---------- API אדמין ----------
app.post('/api/admin/login', (req, res) => {
  const ip = clientIP(req);
  if (!rateLimit('login:' + ip, 10, 10 * 60_000)) return res.status(429).json({ error: 'יותר מדי ניסיונות — המתינו 10 דקות' });
  const { user, pass } = req.body || {};
  if (user === ADMIN_USER && pass === ADMIN_PASS && ADMIN_PASS !== 'change-me-now') {
    const token = makeToken();
    sessions.set(token, { user, ts: Date.now() });
    return res.json({ token });
  }
  if (ADMIN_PASS === 'change-me-now' && user === ADMIN_USER && pass === ADMIN_PASS) {
    const token = makeToken();
    sessions.set(token, { user, ts: Date.now() });
    return res.json({ token, warning: 'סיסמת ברירת מחדל! הגדירו ADMIN_PASS ב-Render מיד.' });
  }
  res.status(401).json({ error: 'שם משתמש או סיסמה שגויים' });
});

app.get('/api/admin/data', auth, (req, res) => {
  res.json({ content: db.content, images: db.images, articles: db.articles, leads: db.leads });
});

app.post('/api/admin/content', auth, (req, res) => {
  const c = req.body || {};
  // עדכון סלקטיבי — רק מפתחות מוכרים
  for (const k of ['hero', 'about', 'contact', 'seo', 'marketing', 'notify']) if (c[k]) db.content[k] = { ...db.content[k], ...c[k] };
  for (const k of ['areas', 'faq', 'results']) if (Array.isArray(c[k])) db.content[k] = c[k].slice(0, 20);
  saveDB();
  res.json({ ok: true });
});

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024 } });
app.post('/api/admin/image/:slot', auth, upload.single('image'), async (req, res) => {
  try {
    const slot = ['about','share'].includes(req.params.slot) ? req.params.slot : 'hero';
    let buf, mime;
    if (slot === 'share') { // תמונת שיתוף לווטסאפ/פייסבוק — JPEG בגודל התקני 1200x630
      buf = await sharp(req.file.buffer).rotate().resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 82 }).toBuffer();
      mime = 'jpeg';
    } else {
      buf = await sharp(req.file.buffer).rotate().resize({ width: 1800, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
      mime = 'webp';
    }
    db.images[slot] = 'data:image/' + mime + ';base64,' + buf.toString('base64');
    saveDB();
    res.json({ ok: true, size: buf.length });
  } catch (e) {
    res.status(400).json({ error: 'הקובץ אינו תמונה תקינה' }); // sharp נכשל = קובץ חשוד, לא נשמר
  }
});

app.post('/api/admin/article', auth, (req, res) => {
  const a = req.body || {};
  const clean = {
    id: a.id && db.articles.some(x => x.id === a.id) ? a.id : 'art_' + crypto.randomBytes(5).toString('hex'),
    title: String(a.title || '').slice(0, 150),
    summary: String(a.summary || '').slice(0, 300),
    body: String(a.body || '').slice(0, 20000),
    date: a.date || new Date().toISOString().slice(0, 10),
    published: a.published !== false
  };
  if (!clean.title) return res.status(400).json({ error: 'חסרה כותרת' });
  const i = db.articles.findIndex(x => x.id === clean.id);
  if (i >= 0) db.articles[i] = clean; else db.articles.unshift(clean);
  saveDB();
  res.json({ ok: true, id: clean.id });
});

app.delete('/api/admin/article/:id', auth, (req, res) => {
  db.articles = db.articles.filter(x => x.id !== req.params.id);
  saveDB();
  res.json({ ok: true });
});

app.post('/api/admin/lead/:id/status', auth, (req, res) => {
  const l = db.leads.find(x => x.id === req.params.id);
  if (!l) return res.status(404).json({ error: 'ליד לא נמצא' });
  l.status = ['new', 'contacted', 'closed'].includes(req.body.status) ? req.body.status : l.status;
  saveDB();
  res.json({ ok: true });
});

app.get('/api/admin/leads.csv', auth, (req, res) => {
  const rows = [['תאריך', 'שם', 'טלפון', 'אימייל', 'נושא', 'הודעה', 'מקור', 'סטטוס']];
  for (const l of db.leads) rows.push([l.at, l.name, l.phone, l.email || '', l.topic, (l.message || '').replace(/\n/g, ' '), l.source || '', l.status]);
  const safeCell = c => {
    let s = String(c ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // נטרול הזרקת נוסחאות באקסל
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const csv = '\uFEFF' + rows.map(r => r.map(safeCell).join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="leads.csv"');
  res.send(csv);
});

// ---------- וואטסאפ (אדמין) ----------
app.get('/api/admin/wa/status', auth, (req, res) => res.json(notify.status()));
app.post('/api/admin/wa/start', auth, (req, res) => { notify.start(); res.json({ ok: true }); });
app.post('/api/admin/wa/stop', auth, async (req, res) => { await notify.stop(!!(req.body || {}).reset); res.json({ ok: true }); });
app.post('/api/admin/wa/test', auth, async (req, res) => res.json(await notify.test()));

// ---------- הפעלה ----------
notify.init({ getDB: () => db, saveDB });
loadDB().then(() => {
  app.listen(PORT, () => console.log(`ארז גלעד — האתר רץ על פורט ${PORT}`));
});
