# Vercel deployment

## Before deploying

Create a Supabase project with a PostgreSQL database and a public Storage bucket named `uploads` (or set `SUPABASE_STORAGE_BUCKET` to your bucket name), a Resend API key and verified sender, and (if enabling Google sign-in) a Google OAuth web client. This app uses Prisma to connect directly to Supabase Postgres; it does not require the Supabase JavaScript client.

**The repository currently has no Prisma migration files.** Before the first production deployment, generate and commit an initial PostgreSQL migration using an available PostgreSQL database. `npx prisma migrate deploy` cannot create the schema if there are no committed migrations.

## Environment variables

Set production values in Vercel under **Project Settings → Environment Variables**. Use the same values for Preview only if those deployments should connect to the same services; preferably use separate preview resources.

| Name | What it is | Where to get it | Required |
|---|---|---|---|
| `DATABASE_URL` | Runtime PostgreSQL connection used by Prisma. | Supabase dashboard → **Connect** → Transaction pooler (port `6543`). Add `pgbouncer=true` to the URL. | Yes |
| `DIRECT_URL` | Non-transaction-pooled PostgreSQL connection used by Prisma CLI migrations. | Supabase dashboard → **Connect** → Session pooler (port `5432`) or direct connection. | For migrations |
| `AUTH_SECRET` | Secret used by Auth.js to sign/encrypt session data. | Generate a strong random value, e.g. `openssl rand -base64 32`. | Yes |
| `AUTH_TRUST_HOST` | Enables Auth.js host trust behind Vercel’s proxy. Set to `true`. | Set the literal value `true` in Vercel. | Yes |
| `AUTH_URL` | Canonical deployed origin used to construct password-reset links, e.g. `https://YOURDOMAIN`. | Your Vercel production domain or configured custom domain. | Yes |
| `SUPABASE_URL` | Supabase project URL used by the screenshot storage client. | Supabase dashboard → Project Settings → API. | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key used for screenshot uploads and deletions. | Supabase dashboard → Project Settings → API → service role key. Never expose it to the browser. | Yes |
| `SUPABASE_STORAGE_BUCKET` | Public bucket used for screenshot objects. | Set to `uploads`, or to the name of the public bucket you created. | Yes |
| `RESEND_API_KEY` | API key used to send password-reset emails. | Resend dashboard → API Keys. | Yes |
| `EMAIL_FROM` | Sender address displayed on reset emails. It must be authorized by Resend. | Configure and verify a sender/domain in Resend; use that sender address. | Yes |
| `AUTH_GOOGLE_ID` | Google OAuth client ID; enables Google sign-in when paired with the secret. | Google Cloud Console → APIs & Services → Credentials → OAuth client. | No |
| `AUTH_GOOGLE_SECRET` | Google OAuth client secret. | The same Google Cloud OAuth web client. | No |
| `NODE_ENV` | Runtime environment checked by the app for production/development behavior. | Set automatically by Next.js/Vercel; do not normally configure manually. | No |
| `UI_CAPTURE_URL` | Base URL used by the optional UI screenshot-capture script. | The local or test deployment URL being captured. | No |
| `UI_CAPTURE_EMAIL` | Login email used by the optional UI screenshot-capture script. | A dedicated test account. | No |
| `UI_CAPTURE_PASSWORD` | Login password used by the optional UI screenshot-capture script. | The dedicated test account’s password. | No |
| `UI_CAPTURE_BROWSER` | Optional path to the browser executable used by the capture script. | Local browser installation; defaults to the Windows Edge path in the script. | No |

Do not commit production credentials or put them in source files.

## Deploy to Vercel

1. Make sure the initial PostgreSQL migration has been generated, reviewed, and committed.
2. Push the project to GitHub, for example: `git push origin main`.
3. In Vercel, choose **Add New → Project** and import `delvons528-lab/bend-time-journal`.
4. Keep the detected Next.js framework settings. Add the production environment variables from the table above. Set `AUTH_URL` to the canonical production origin and `AUTH_TRUST_HOST` to `true`.
5. Apply the committed migrations to the production database as described below.
6. Deploy the project from Vercel.
7. Visit `https://YOURDOMAIN/api/health`. `{"status":"ok"}` confirms the database connection works. It does not check whether Prisma tables have been created; run the migration before testing sign-up.

## Generate and apply database migrations

For the first migration, set `DIRECT_URL` to your Supabase Session pooler or direct PostgreSQL URL, then create a migration from the Prisma schema. Review and commit the resulting migration directory:

```powershell
$env:DIRECT_URL = "<Supabase Session pooler or direct PostgreSQL connection string>"
npx prisma migrate dev --name init_postgres --create-only
# Review and commit prisma/migrations before continuing.
```

Apply committed migrations to production with `migrate deploy` (not `migrate dev`):

```powershell
$env:DIRECT_URL = "<Supabase Session pooler or direct PostgreSQL connection string>"
npx prisma migrate deploy
Remove-Item Env:DIRECT_URL
```

The current repository has no migration files yet, so generate and commit the initial migration before running the production command. Do not use `prisma migrate reset` against production.

## Optional demo seed

The seed is for a disposable development or staging database only. It creates the `demo@bendtime.dev` demo user and sample accounts/trades, and resets demo records for its fixed demo account IDs. **Do not run it against production or a database containing real user data.**

```powershell
$env:DATABASE_URL = "<Non-production PostgreSQL connection string>"
npm run seed
Remove-Item Env:DATABASE_URL
```

## Google Cloud OAuth checklist

- Create an OAuth client with application type **Web application**.
- Add `https://YOURDOMAIN` as an authorized JavaScript origin.
- Add `https://YOURDOMAIN/api/auth/callback/google` as an authorized redirect URI.
- Configure and publish the OAuth consent screen. While it is in testing mode, add permitted test users.
- Set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` in Vercel and redeploy.
