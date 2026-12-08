# Bend Time Journal

Bend Time Journal is a trading journal with a public landing page and an authenticated workspace. Phase 1 added registration, login, password recovery, onboarding, and the shared workspace shell. Phase 2 added the trade log, add/edit flow, case studies, calculations, CSV export, and protected local screenshot uploads. Phase 3 adds the data-backed dashboard, monthly calendar, and analytics views. Playbook, account management, CSV imports, profile, settings, and help are planned for the next phases.

## Run locally

```bash
npm install
```

Copy `.env.example` to `.env`, then replace `AUTH_SECRET` with a random value (for example, `openssl rand -base64 32`). Prepare and seed the local database, then start the app:

```bash
npm run db:push
npm run seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The demo login is `demo@bendtime.dev` / `Demo1234!`. The seed stores a bcrypt hash and does not print the password.

## Phase 2 routes

- `/app/trades` lists trades with search, filters, sorting, pagination, bulk actions, and CSV export.
- `/app/trades/new` adds a trade; `/app/trades/[id]/edit` edits an owned trade.
- `/app/trades/[id]` shows the case study, screenshots, execution details, and neighboring trades.
- `/api/trades/export` exports the active trade-log view as CSV.
- `/api/uploads/screenshots` accepts PNG, JPG, and WebP screenshots up to 5 MB.

Screenshot files are stored locally under `public/uploads/{userId}`. The workspace proxy checks the signed-in user against the owner folder before serving those paths. Replace the functions in `lib/storage.ts` when moving uploads to another storage service.

## Phase 3 routes

- /app/dashboard shows filtered performance metrics, an equity curve, current account guardrails, a mini P&L calendar, insights, and recent trades.
- /app/calendar shows monthly realized P&L and trade counts, weekly totals, and a selected-day trade panel.
- /app/analytics compares results by setup, session, day, symbol, market condition, direction, mistakes, psychology, entry time, duration, and R-multiple.
- Analytics use the selected account and date range. Closed results are dated by exit time; open trades use entry time. All-account monetary totals are shown only when selected accounts share one currency.

## Project structure

- `app/` contains the App Router pages, protected trade actions, and route handlers.
- `components/landing/`, `components/auth/`, `components/app/`, and `components/trades/` contain the public landing, account forms, workspace shell, and journal UI.
- `lib/calculations.ts` contains pure per-trade and aggregate calculations; `lib/calculations.test.ts` covers the calculation edge cases with Vitest.
- `lib/trades/` contains scoped trade queries and filter handling.
- `prisma/schema.prisma` defines user, auth, trading, setup, tag, import, reset-token, and rate-limit models.
- `prisma/seed.ts` creates one demo user, two accounts, and 60 sample forex trades.

The SQLite database is stored at `prisma/dev.db`. To move to PostgreSQL, change the Prisma datasource provider and `DATABASE_URL`; the runtime selects the PostgreSQL adapter from the URL. Run the Prisma generation and migration or push steps for the target database before starting the app.

Google sign-in is optional. Set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` in `.env` to enable it. Theme selection is saved in local storage when available.

## Checks

```bash
npm test
npm run build
npm run lint
```

The landing page uses Recharts, lucide-react, and Framer Motion. Its charts and metrics are illustrative and do not use journal data.
