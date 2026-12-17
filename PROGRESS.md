# Bend Time Journal progress

## Status

- Phases 1 to 5: **COMPLETE**.
- Vercel production-readiness implementation tasks: **COMPLETE**. PostgreSQL configuration, Vercel Blob uploads, Resend password-reset email, production Auth settings, `/api/health`, and deployment documentation are in place.
- Production deployment itself is not verified. The PostgreSQL initial migration has not yet been generated because no PostgreSQL connection was available. Generate and commit that migration before deploying.

## Completed phases

- Phase 1: public landing page, registration, sign-in, password recovery, onboarding, and the authenticated app shell.
- Phase 2: trade logging and editing, case studies, per-trade calculations, search and filters, CSV export, protected screenshot uploads, and calculation unit tests.
- Phase 3: account- and date-filtered dashboard metrics, equity curve, current guardrail progress, monthly mini calendar, recent trades, journal insights, full P&L calendar with weekly totals and day details, and analytics for breakdowns, mistakes, psychology, time, and R distribution.
- Phase 4: account management, Playbook setups and criteria, and broker CSV imports with mapping templates, validation, duplicate handling, and undo.
- Phase 5: profile, workspace settings, and Help.

## How to test locally

- Sign in at http://localhost:3000/login with demo@bendtime.dev / Demo1234!
- Review the dashboard at http://localhost:3000/app/dashboard. Change the account and date range in the top bar and confirm the figures update.
- Open http://localhost:3000/app/calendar, move between months, select a day, and open one of its trades.
- Open http://localhost:3000/app/analytics and switch each tab and breakdown.
- Change the theme and check the pages at mobile width, including 360px.

## Decisions

- Dashboard and analytics outcomes are grouped by exit time; open trades use entry time. This makes realized P&L land on the close date in the calendar.
- The calendar month controls also set a matching custom global date range so the other pages keep the same selected period.
- Live drawdown and target guardrails use current account history even when the performance cards show a historical range.
- All-account currency totals are hidden when active accounts use different currencies because the app has no exchange-rate conversion.
- Risk progress is green below 70%, amber from 70% to below 90%, and red at 90% or above; the earlier brief referenced severity colors without defining thresholds.

## Blocked / needs William

- Create the Neon PostgreSQL database and set its production `DATABASE_URL`.
- Generate and commit the initial PostgreSQL migration, then apply it with `npx prisma migrate deploy`. The repository currently has no migration files.
- Create/configure the public Supabase Storage bucket and service role key, Resend sender/API key, and Google OAuth client; add the required production variables in Vercel.
- Deploy and verify `https://YOURDOMAIN/api/health`.

## Known issues

- The initial PostgreSQL migration and a live production deployment have not been verified.
- The dashboard analytics query loads the selected account history for aggregation; very large journals may benefit from database-side aggregation or pagination.
- Local development uses the local upload fallback only when `SUPABASE_URL` is empty; production uploads require `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_STORAGE_BUCKET`.
