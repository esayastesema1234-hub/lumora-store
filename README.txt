LUMORA: FRONTEND & BACKEND ON NETLIFY + CLOUD DATABASE ON TURSO
====================================================================

Yes! You can host BOTH the Frontend (`public/index.html`) AND the Backend API
(`netlify/functions/api.js` + `app.js`) together on **Netlify**, while storing all
data permanently in **Turso** (Cloud SQLite).

STEP 1 — Create Free Turso Database:
1. Sign up at https://turso.tech
2. Create a database (e.g., `lumora-db`).
3. Copy:
   - `TURSO_DATABASE_URL` (starts with `libsql://...`)
   - `TURSO_AUTH_TOKEN`

STEP 2 — Deploy to Netlify:
1. Push this folder to a GitHub repository (or connect it to Netlify).
2. In Netlify Site Settings -> Environment variables, add:
   - `TURSO_DATABASE_URL` = your Turso URL
   - `TURSO_AUTH_TOKEN` = your Turso Auth Token
3. Deploy! Netlify automatically serves:
   - Frontend from `public/index.html`
   - Backend API at `/api/*` via `netlify/functions/api.js`

ADMIN ACCESS:
- Press Ctrl + Shift + L or open `/#lumora-staff`
- Default Owner PIN: 1234
- Default Co-Admin PIN: 5678
