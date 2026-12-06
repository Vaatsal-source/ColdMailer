# Coldstart

Cold email that is true and personal, for people who want to work at Indian startups.

Add your background, get founders ranked by what you genuinely share with them, review a short email built only from those shared facts, and track what happens next. Built as an assignment for Proofr. Free tiers and open-source models only, with no paid API keys.

## How it works

| Step | What happens |
| --- | --- |
| **1. Background** | Upload a CV (PDF) or paste text. Education, companies, skills and interests are extracted with `pdf-parse` and rules, then confirmed by you. |
| **2. People** | Founders are ranked by a deterministic overlap score (65%) plus local MiniLM semantic similarity (35%). Every match shows the facts behind it. |
| **3. Profile** | The founder's background, their startup, and an email finder (pattern candidates plus an MX check). |
| **4. Review** | Template drafts built only from confirmed facts, with phrase-bank autocomplete (Ctrl+Space accepts). |
| **5. Outreach** | Send a test to yourself and track it: `queued → sent`, with retries on failure, then record what happened next (`opened`, `replied`, `bounced`). |

**Safety:** sending to founders is disabled. No function that sends accepts a recipient; the worker looks up the signed-in user's own address, so a send can only ever reach you.

## Stack

Next.js 16 · TypeScript · Tailwind 4 · three.js · Neon Postgres + Neon Auth · Drizzle ORM · `@huggingface/transformers` (all-MiniLM-L6-v2) · `pdf-parse` · Nodemailer

## Run locally

Requires **Node 22.18+** and a Neon project with Postgres and Auth enabled.

```bash
npm install
cp .env.example .env.local   # then fill in the values below
npm run db:migrate           # create tables
npm run db:seed              # load startups + founders (downloads MiniLM once)
npm run dev                  # http://localhost:3000
```

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon pooled connection (app traffic) |
| `DATABASE_URL_UNPOOLED` | Neon direct connection (migrations, seed) |
| `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL` | Neon Auth endpoints |
| `NEON_AUTH_COOKIE_SECRET` | 32+ random characters (`openssl rand -base64 32`) |
| `NEXT_PUBLIC_APP_URL` | Optional fallback origin. OAuth redirects use the request host |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional. Your own Google OAuth client, for Gmail sending |
| `CRON_SECRET` | Optional. Bearer secret for `/api/cron/send-queue` |

Secrets live in `.env.local`, which is git-ignored. `neon deploy` fills the Neon variables for you.

| Command | Description |
| --- | --- |
| `npm test` | Unit tests: extraction, scoring, ranking, autocomplete, encryption, timing |
| `npm run eval:extract` | CV-extraction accuracy on labelled cases (precision, recall, F1) |
| `npm run perf -- <url>` | Latency of the key routes, with a throwaway account that is deleted afterwards |
| `npm run lint` / `typecheck` | ESLint / TypeScript |
| `npm run db:generate` / `db:migrate` | Create / apply Drizzle migrations |
| `npm run db:check` | Verify the database connection and tables |

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs lint, type-check, tests and a production build on every push and pull request. The build step uses placeholder values only; no secrets are stored in CI. Deploys are handled by the hosting platform's Git integration (e.g. Vercel). A manual-only workflow, `db-migrate.yml`, applies database migrations on request and needs a `DATABASE_URL_UNPOOLED` environment secret.

## Safety and limits

- **Rate limiting.** Postgres-backed fixed windows per user (CV parsing 10/hour, profile saves 30/hour, draft saves 120/hour, sends 20/hour) and per IP for sign-in and sign-up attempts (20 per 10 minutes). Over the limit returns `429` with `Retry-After`.
- **Your data.** *Delete my account and data* on the Outreach page removes the profile, drafts, outreach log, Gmail connection (revoked at Google) and the sign-in account. See `/privacy`.

## Sending

Test sends use one of two transports:

- **Preview inbox (default, no setup).** [Ethereal](https://ethereal.email), a free fake SMTP service. Nothing is delivered; you get a link to view the email. Test content passes through that third-party service, so avoid sensitive text.
- **Gmail (optional).** *Connect Gmail* on the Outreach page sends the test to your own inbox. It asks only for `gmail.send`, which cannot read mail, and the refresh token is stored encrypted (AES-256-GCM). To enable it, create a Google OAuth *Web application* client with the Gmail API on, add yourself as a test user, and register the redirect URI `http://localhost:3000/api/gmail/callback`.

Sends are queued in Postgres and claimed with `FOR UPDATE SKIP LOCKED`, so concurrent workers never take the same job. Failures retry with backoff (2, then 4 minutes), then show as `failed` with the reason. A send is attempted immediately when queued. A scheduled workflow (`.github/workflows/send-queue.yml`, every 10 minutes) calls `GET /api/cron/send-queue` to retry the rest. Set a `CRON_SECRET` secret and an `APP_URL` variable in the repository, and the same `CRON_SECRET` on the host; until both exist the job skips itself.

## Autocomplete

A hand-written phrase bank (`src/lib/suggest/suggest.ts`), not a model. It finds the first part of the email still missing (opener, intro, hook, why, ask, close) and offers matching sentences, filled only from confirmed facts. A sentence whose facts are missing is dropped, so a suggestion never contains a blank or an invented claim. It runs in the browser with no network.

## Data

29 startups and 51 founders, curated with AI assistance from public information. The founder education and past-employer facts behind personalised hooks were checked against public web sources: 24 of 27 confirmed, 1 corrected and 2 removed as unsupported (details in `src/data/startups.ts`). Facts are left empty when unconfirmed. **Re-verify against a primary source before real outreach.** No email addresses are stored; candidates are inferred from name and domain and always labelled unverified.

## Project layout

```
src/app/          routes: landing, /app tool screens, /api
src/components/   landing (3D hero) and tool UI
src/lib/          db, auth, extraction, matching, email finder, mail, autocomplete
src/data/         startup + founder seed
scripts/          seed, DB check, port-25 check
tests/            node:test unit tests
```

## Known limitations

- **Gmail is in Google's testing mode:** only listed test users can connect (up to 100) and refresh tokens expire after 7 days. Public use needs Google's verification for the sensitive `gmail.send` scope.
- **Mailbox verification is MX-level only.** Outbound port 25 is blocked on most home networks and clouds, so SMTP probing needs a VPS or a paid verifier. The probe in `src/lib/email/find.ts` is not run against founders.
- **Local MiniLM on serverless** may be heavy to deploy. If the model cannot load, ranking falls back to overlap only, and the UI says so.
- **Local DNS:** if `*.neon.tech` does not resolve on your network, run with `NODE_OPTIONS="--require ./scripts/dev-dns.cjs"`, or set your DNS to 8.8.8.8.
