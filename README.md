# אתר משרד עו"ד ונוטריון ארז גלעד

דף נחיתה + דשבורד ניהול. Node/Express, מבנה שטוח, db.json עם גיבוי GitHub אופציונלי.

## הרצה מקומית
```
npm install
set ADMIN_PASS=הסיסמה-שלך   (Windows)  |  export ADMIN_PASS=... (Linux)
node server.js
```
אתר: http://localhost:3000 · ניהול: http://localhost:3000/admin (משתמש: erez)

## משתני סביבה (ב-Render → Environment)
| משתנה | חובה | הסבר |
|--------|------|------|
| ADMIN_PASS | ✅ | סיסמת הדשבורד. בלי להגדיר — login חסום (חוץ מברירת מחדל עם אזהרה) |
| ADMIN_USER | | ברירת מחדל: erez |
| GITHUB_TOKEN | מומלץ | טוקן לגיבוי db.json (בלעדיו הנתונים נמחקים בכל deploy!) |
| BACKUP_REPO | מומלץ | ריפו נתונים **Private**, למשל user/erez-law-data |
| BACKUP_BRANCH | | ברירת מחדל main |

## פריסה ל-Render
לפי הסקיל render-github-deploy: ריפו קוד נפרד מריפו נתונים, מבנה שטוח,
render.yaml מוכן. **plan: starter** (לא free — אתר עסקי לא יכול לישון 15 דק').

## מה יש בדשבורד
לידים (+CSV) · תוכן וכותרות · תמונות רקע (נדחסות ל-WebP אוטומטית) ·
כתבות ומדריכים · תחומי עיסוק · הצלחות המשרד · שאלות נפוצות

## אבטחה מובנית
rate limiting על login ועל שליחת לידים · honeypot נגד בוטים ·
re-encode תמונות דרך sharp (חוסם SVG/HTML זדוני) · טוקנים עם crypto.randomBytes ·
קבצי מקור ו-db חסומים להורדה · סיסמה רק מ-env

## התראות ומענה אוטומטי (notify.js)
- **וואטסאפ:** דשבורד → טאב "💬 וואטסאפ והתראות" → התחבר → ארז סורק QR. מאותו רגע: התראה על כל ליד + מענה אוטומטי ללקוח.
- ⚠️ Session נמחק בכל deploy (Render ephemeral) → סריקה מחדש. אם יש קריסות זיכרון → שדרוג ל-Standard.
- **מייל:** דורש env `SMTP_USER` + `SMTP_PASS` (Gmail App Password, לא הסיסמה הרגילה).
- מענה אוטומטי ללקוח: הודעה אחת, בהשהיה 25–85 שנ' (טבעי, לא ספאם). תבניות לפי נושא — עריכות בדשבורד.
