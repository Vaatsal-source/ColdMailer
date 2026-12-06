# Coldstart

Cold email that is true and personal, for people who want to work at Indian startups.

Add your background, get founders ranked by what you genuinely share with them, review a short email built only from those shared facts, and track what happens next. Built as an assignment for Proofr. Free tiers and open-source models only, with no paid API keys.

## How it works

| Step | What happens |
| --- | --- |
| **1. Background** | Upload a CV (PDF) or paste text. Education, companies, skills and interests are extracted with `pdf-parse` and rules, then confirmed by you. |
| **2. People** | Founders are ranked by what you share with them: school, past employer, domain. A small local MiniLM similarity score breaks ties. Every match shows the facts behind it. |
| **3. Profile** | The founder's background with the sources for each fact, their startup, and an email finder (pattern candidates, an MX check, and a way to learn a company's pattern from an address you know). |
| **4. Review** | Template drafts built only from confirmed facts, with alternative wording, phrase-bank autocomplete (Ctrl+Space accepts) and a live **claim check** that flags anything the draft says that you haven't confirmed. |
| **5. Outreach** | Send a test to yourself and track it: `queued → sent`, with retries on failure, then record what happened next (`opened`, `replied`, `bounced`). |
| **Calendar** | Follow-up reminders for sent emails (suggested five days later, editable), appointments you add for a call or interview, and an `.ics` download or *Add to Google Calendar* link for each. |
| **Profile** | Your account, the name that signs your emails, your confirmed background, the Gmail connection, and *Delete my account and data*. |

**Dates without reading your inbox.** Coldstart never reads mail. To pull dates out of a founder's reply, paste it on the Calendar page: simple rules find days and times (`15 Dec at 3:30 pm`, `Friday at 4pm`, `11/12/2026`) in your browser, nothing pasted is sent or stored, and you confirm each one. A date with no time is marked, not guessed. Numeric dates are read day first, and all times are India time (IST).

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
| `npm test` | Unit and property tests |
| `npm run lint` / `typecheck` | ESLint / TypeScript |
| `npm run db:generate` / `db:migrate` | Create / apply Drizzle migrations |
| `npm run db:check` | Verify the database connection and tables |
| `npm run db:sync-facts` | Apply the founder facts and their sources to the database without changing any id |
| `npm run eval:extract` | CV-extraction accuracy on labelled cases (precision, recall, F1) |
| `npm run eval:ranking` | Ranking quality on graded synthetic profiles (nDCG@5). Add `--semantic --sweep` to compare weights |
| `npm run eval:emails -- file.csv` | Email-pattern accuracy on addresses you hold. `--demo` shows the output on fictional data |
| `npm run verify:facts` | Re-reads every founder fact's source pages and confirms they still say it |
| `npm run perf -- <url>` | Latency of the key routes, using a throwaway account that is deleted afterwards |

## Accuracy

Each part has its own measurement, and each measurement says what it cannot show.

- **CV extraction.** 52 labelled cases in `evals/extraction`, in four rounds written at different times. Round 4 was written last and scored once before any tuning on it: 87% F1 against 78% for the previous extractor. Cases used to improve the extractor are not independent evidence, so the headline 99% on all cases is a development score. Known gaps: a school outside the institute list, an institute mentioned but not attended, a lowercase `rust`. The CVs and labels are synthetic and were written by the same person.
- **Ranking.** 13 graded synthetic profiles in `evals/ranking` (rubric in `profiles.ts`), scored with nDCG@5. It rose from 82% to 98% through a narrower `Payments` skill mapping, a lower weight for a different IIT campus, matching company names across divisions ("Microsoft" and "Microsoft Research India"), and verified founder employers. The semantic score was cut from 35% to a 5% tie-breaker because the sweep showed it added nothing measurable and hurt when weighted heavily. The grades are one person's judgement, so this guards against regressions and compares changes; it is not ground truth about real users.
- **Founder facts.** 29 startups and 51 founders, curated with AI assistance from public information. Each of the 31 education and past-employer facts has recorded sources in `src/data/provenance.ts`, shown on the founder's page, and `npm run verify:facts` re-reads them. A test fails if a fact has no source. One fact was corrected and two removed as unsupported. Re-verify against a primary source before real outreach. No email addresses are stored.
- **Draft correctness.** The claim check (`src/lib/suggest/audit.ts`) flags any school, employer, skill or interest in a draft that is not a confirmed fact. A property test runs it over about 4,600 generated drafts (every founder, six sender profiles, every template, variant and autocomplete walk), so a future template edit cannot quietly introduce a claim.
- **Email patterns.** Generated in a fixed order that is an assumption. Real accuracy is unmeasured, because the repository ships no real addresses and mail servers are not probed. `npm run eval:emails` measures it on a list you hold, and the founder page lets you paste a colleague's address to learn the company's pattern, in the browser only.

## Sending

Test sends use one of two transports:

- **Preview inbox (default, no setup).** [Ethereal](https://ethereal.email), a free fake SMTP service. Nothing is delivered; you get a link to view the email. Test content passes through that third-party service, so avoid sensitive text.
- **Gmail (optional).** *Connect Gmail* on the Outreach page sends the test to your own inbox. It asks only for `gmail.send`, which cannot read mail, and the refresh token is stored encrypted (AES-256-GCM). To enable it, create a Google OAuth *Web application* client with the Gmail API on, add yourself as a test user, and register the redirect URI `http://localhost:3000/api/gmail/callback`.

Sends are queued in Postgres and claimed with `FOR UPDATE SKIP LOCKED`, so concurrent workers never take the same job. Failures retry with backoff (2, then 4 minutes), then show as `failed` with the reason. A send is attempted immediately when queued. A scheduled workflow (`.github/workflows/send-queue.yml`, every 10 minutes) calls `GET /api/cron/send-queue` to retry the rest. Set a `CRON_SECRET` secret and an `APP_URL` variable in the repository, and the same `CRON_SECRET` on the host; until both exist the job skips itself.

## Safety and limits

- **Rate limiting.** Postgres-backed fixed windows per user (CV parsing 10/hour, profile saves 30/hour, draft saves 120/hour, sends 20/hour) and per IP for sign-in and sign-up attempts (20 per 10 minutes). Over the limit returns `429` with `Retry-After`.
- **Your data.** *Delete my account and data* on the Outreach page removes the profile, drafts, outreach log, Gmail connection (revoked at Google) and the sign-in account. See `/privacy`.

## Performance

Founder data is cached in memory per server instance, rankings are computed on the fly instead of being written on every view, and independent database calls run in parallel. Key routes send a `Server-Timing` header. `npm run perf -- <url>` measures them, and it includes the network distance from wherever you run it.

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs lint, type-check, tests, the extraction and ranking evaluations (each with a quality floor) and a production build on every push and pull request. The build step uses placeholder values only; no secrets are stored in CI. Deploys are handled by the hosting platform's Git integration (e.g. Vercel). A manual-only workflow, `db-migrate.yml`, applies database migrations on request and needs a `DATABASE_URL_UNPOOLED` environment secret.

## Project layout

```
src/app/          routes: landing, /app tool screens, /api
src/components/   landing (3D hero) and tool UI
src/lib/          db, auth, extraction, matching, email, mail, autocomplete, claim audit
src/data/         startup + founder seed, and the sources for each fact
scripts/          seed, sync, fact re-check, perf, DB check, port-25 check
evals/            extraction, ranking and email-pattern evaluations
tests/            node:test unit and property tests
```

## Known limitations

- **Gmail is in Google's testing mode:** only listed test users can connect (up to 100) and refresh tokens expire after 7 days. Public use needs Google's verification for the sensitive `gmail.send` scope.
- **Mailbox verification is MX-level only.** Outbound port 25 is blocked on most home networks and clouds, so SMTP probing needs a VPS or a paid verifier. The probe in `src/lib/email/find.ts` is not run against founders.
- **MiniLM on serverless** may be heavy to deploy. If the model cannot load, ranking falls back to overlap only, and the UI says so. Given the ranking evaluation, that fallback costs little.
- **The founder set is small** (29 startups, 51 founders), and the evaluation sets are small and synthetic.
- **Local DNS:** if `*.neon.tech` does not resolve on your network, run with `NODE_OPTIONS="--require ./scripts/dev-dns.cjs"`, or set your DNS to 8.8.8.8.
