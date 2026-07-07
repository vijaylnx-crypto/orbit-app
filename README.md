# 🪐 Orbit — Health Tracker for your Pixel 8

A space-themed app that tracks calorie intake, calories burned, and sleep cycles, with weekly and monthly reports. All data stays on your phone (localStorage) — no account, no server, works offline.

## Install on your Pixel 8 (one-time, ~5 minutes)

The app is a PWA (Progressive Web App). It needs to be served over HTTPS once so Chrome can install it. The easiest free way is **GitHub Pages**:

1. Create a free account at github.com (skip if you have one).
2. Create a new repository, e.g. `orbit-app` (set it to Public).
3. Upload these 5 files into it: `index.html`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png` (use "Add file → Upload files").
4. In the repo: **Settings → Pages → Source: Deploy from a branch → Branch: main / (root) → Save**.
5. After ~1 minute your app is live at `https://<your-username>.github.io/orbit-app/`.
6. On your Pixel 8, open that link in **Chrome** → tap the **⋮ menu → Add to Home screen → Install**.

Orbit now sits on your home screen with its own planet icon, opens fullscreen like a native app, and works fully offline.

> Alternative hosts that also work: Netlify, Vercel, Cloudflare Pages — any static HTTPS host.

## Using the app

- **Today** 🪐 — Orbit dial shows net calories (intake − burned) against your daily goal, plus today's intake, burn, and sleep. Tap ✕ on any entry to delete it.
- **Log** 🛰️ — Food tab: name + calories (quick-add chips for common items). Activity tab: pick an activity and duration; calories auto-calculate from MET values × your body weight (editable).
- **Sleep** 🌙 — bedtime + wake time (handles crossing midnight) + star quality rating. Re-logging the same night updates it.
- **Reports** ✨ — toggle Weekly (7 days) / Monthly (30 days): totals, per-day averages, average sleep, intake-vs-burn bar chart with your goal line, and a sleep-hours chart.
- **⚙ Settings** — daily calorie goal, body weight (drives activity estimates), sleep goal, plus JSON backup export/import and full data erase.

## Tested

36 automated end-to-end tests run in a Pixel-8-sized Chromium browser, covering: sleep math across midnight, MET calorie formulas, logging/deleting all entry types, form validation, duplicate-night handling, weekly & monthly report math, chart rendering, settings persistence, data persistence across restarts, XSS safety, and PWA manifest/service-worker integrity. All pass.

## Notes

- Data lives only on your device. Use **Export backup** occasionally to save a JSON copy.
- This is a wellness tracker, not medical advice.
