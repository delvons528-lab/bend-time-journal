# Bend Time Journal progress

## Done

- Phase 1: public landing page, registration, sign-in, password recovery, onboarding, and the authenticated app shell.
- Phase 2: trade logging and editing, case studies, per-trade calculations, search and filters, CSV export, protected screenshot uploads, and calculation unit tests.
- Phase 3: account- and date-filtered dashboard metrics, equity curve, current guardrail progress, monthly mini calendar, recent trades, journal insights, full P&L calendar with weekly totals and day details, and analytics for breakdowns, mistakes, psychology, time, and R distribution.

## How to test

- Sign in at http://localhost:3000/login with demo@bendtime.dev / Demo1234!
- Review the dashboard at http://localhost:3000/app/dashboard. Change the account and date range in the top bar and confirm the figures update.
- Open http://localhost:3000/app/calendar, move between months, select a day, and open one of its trades.
- Open http://localhost:3000/app/analytics and switch each tab and breakdown.
- Change the theme and check the pages at mobile width, including 360px.

## Decisions I made

- Dashboard and analytics outcomes are grouped by exit time; open trades use entry time. This makes realized P&L land on the close date in the calendar.
- The calendar month controls also set a matching custom global date range so the other pages keep the same selected period.
- Live drawdown and target guardrails use current account history even when the performance cards show a historical range.
- All-account currency totals are hidden when active accounts use different currencies because the app has no exchange-rate conversion.
- Risk progress is green below 70%, amber from 70% to below 90%, and red at 90% or above; the earlier brief referenced severity colors without defining thresholds.

## Blocked / needs William

- None at the Phase 3 checkpoint.

## Known issues and suggested next steps

- Screenshot files are stored locally. Deployment should move them to cloud object storage.
- The database currently uses SQLite. Deployment should use PostgreSQL with an additive migration.
- Password reset currently logs a development link; deployment needs an email provider.
- The dashboard analytics query currently loads the selected account history for aggregation; very large journals may benefit from database-side aggregation or pagination.
- Phases 4 and 5 are next in the unattended work request.
