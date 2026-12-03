# Setup & Operations

Full runbook for local development and production deployment.

## 1. Local development

Prereqs: Node ≥ 22, npm.

```bash
cp .env.example .env.local
npm install
npm run dev
```

Next.js binds to **http://0.0.0.0:3000**. SQLite lives at `.data/akawo.db`;
media files at `.data/media`. Schema is applied automatically on first use.

`.env.local` (gitignored) should include JWT secrets and:

```
LOCAL_DEV=true
EXPOSE_RESET_LINKS=true
```

`LOCAL_DEV=true` enables `POST /api/auth/bootstrap-admin` and
`POST /api/test/reset`. Never set these in production.

### Seed demo data

With the server running:

```bash
npm run db:seed
```

Demo logins (users: `Akawo#Demo1`, admin: `Akawo#Admin1`):

- `admin@akawo.dev`
- `chinedu@akawo.dev`
- `amina@akawo.dev`
- `tunde@akawo.dev`

## 2. Tests

```bash
npm test
npm run typecheck
npm run build
```

## 3. Production

Set `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `LOCAL_DEV=false`,
`EXPOSE_RESET_LINKS=false`. Persist `.data/` (or `DATABASE_PATH` / `MEDIA_DIR`)
across deploys. Optional: Paystack (`GATEWAY_MODE=paystack`) and Resend
(`MAIL_PROVIDER=resend`). Cron: `POST /api/cron/reminders` with
`Authorization: Bearer $CRON_SECRET`.
