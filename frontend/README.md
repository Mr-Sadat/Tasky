# Tasky (تسکی) — frontend

Angular 22 PWA. Persian, RTL, offline, no backend.

- Dev: `npm ci && npm start` → http://localhost:4200
- Build for GitHub Pages: `npm run build:pages`
- Logic tests (no Angular needed): `npx tsx scripts/selftest.ts`
- Rebuild quotes: `python3 scripts/build-quotes.py`

Deployed automatically by `.github/workflows/deploy.yml` on every push to `main`.
