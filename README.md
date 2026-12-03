# Akawo

Full-stack Next.js Nigerian savings and contribution platform.

## Stack

- Next.js 15 App Router + React 18
- Hono API mounted at `/api` (`src/server`)
- SQLite via Node `node:sqlite` (`.data/akawo.db`)
- Disk media store (`.data/media`)

## Develop

```bash
cp .env.example .env.local
npm install
npm run dev
```

The app binds to `0.0.0.0:3000`.

```bash
npm run db:seed   # after the server is up
npm test
npm run typecheck
npm run build
```

Demo (after seed): `admin@akawo.dev` / `Akawo#Admin1`, members use `Akawo#Demo1`.

## Layout

- `src/app` — pages, layouts, catch-all API route
- `src/server` — Hono app, SQLite, services, routes
- `src/lib` — browser API client and auth
- `android/` — native client (same `/api` envelope)
