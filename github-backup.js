// github-backup.js — גיבוי db.json לריפו GitHub פרטי (אופציונלי, מופעל ע"י env)
// env: GITHUB_TOKEN, BACKUP_REPO="user/erez-law-data", BACKUP_BRANCH (ברירת מחדל main)
const OWNER_REPO = process.env.BACKUP_REPO;
const TOKEN = process.env.GITHUB_TOKEN;
const BRANCH = process.env.BACKUP_BRANCH || 'main';
const API = OWNER_REPO ? `https://api.github.com/repos/${OWNER_REPO}/contents/db.json` : null;

let timer = null;

function hdr() {
  return {
    Authorization: `Bearer ${TOKEN}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'erez-law-backup'
  };
}

async function pull() {
  if (!TOKEN || !API) return null;
  const r = await fetch(`${API}?ref=${BRANCH}`, { headers: hdr() });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('pull failed ' + r.status);
  const j = await r.json();
  return Buffer.from(j.content, 'base64').toString('utf8');
}

function schedulePush(dbObject) {
  if (!TOKEN || !API) return;
  clearTimeout(timer);
  timer = setTimeout(() => push(dbObject).catch(e => console.error('backup push:', e.message)), 4000);
}

async function push(dbObject) {
  const content = Buffer.from(JSON.stringify(dbObject, null, 2)).toString('base64');
  let sha;
  const cur = await fetch(`${API}?ref=${BRANCH}`, { headers: hdr() });
  if (cur.ok) sha = (await cur.json()).sha;
  const body = { message: `backup ${new Date().toISOString()}`, content, branch: BRANCH };
  if (sha) body.sha = sha;
  const r = await fetch(API, { method: 'PUT', headers: hdr(), body: JSON.stringify(body) });
  if (r.status === 409) { // התנגשות SHA — נסה שוב עם sha טרי
    const again = await fetch(`${API}?ref=${BRANCH}`, { headers: hdr() });
    if (again.ok) { body.sha = (await again.json()).sha;
      const r2 = await fetch(API, { method: 'PUT', headers: hdr(), body: JSON.stringify(body) });
      if (!r2.ok) throw new Error('push retry failed ' + r2.status);
      return;
    }
  }
  if (!r.ok) throw new Error('push failed ' + r.status);
}

module.exports = { pull, push, schedulePush };
