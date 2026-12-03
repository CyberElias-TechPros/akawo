# Contributing

## Ground rules

- **Root causes, not symptoms.** If a workaround is tempting, find the
  invariant it breaks.
- **No fake completion.** Every state the UI shows must be backed by real
  data (no hard-coded "success").
- **Server-side authorization is law.** The frontend is convenience only;
  the Hono API enforces every permission.
- Keep money in integer kobo below the API boundary; NGN major units above
  it.

## Branches & PRs

- Branch from `master`, small focused PRs, descriptive titles.
- Keep the unified app green:

  `npm run typecheck && npm test && npm run build`

## Code style

- TypeScript strict mode (`"strict": true`).
- 4-space indent, single quotes, semicolons (match existing files).
- API routes follow the Hono + `AppEnv` pattern in `src/server/types.ts`.
- Pages live in `src/app`; browser client in `src/lib`.
