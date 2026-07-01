# HrishFin — Personal Wealth OS

A production-quality, **single-owner** personal finance application for an Indian
household. It tracks net worth, manages every asset class, imports bank and
credit-card statements, runs portfolio analytics (XIRR/CAGR), plans goals, and
ships an **AI copilot** grounded in your own database plus an **investment
research** workbench powered by OpenBB.

> Single-user by design: only one account (`OWNER_EMAIL`) can ever sign in.
> Sign-ups are blocked in middleware, in a server action, and by a database
> trigger (defense in depth).

---

## Features

| Area | What you get |
| --- | --- |
| **Dashboard** | Net worth, asset allocation, monthly cash flow, portfolio performance, goal progress |
| **Assets** | Indian stocks, US stocks, mutual funds, ETFs, fixed deposits, EPF, gold — bifurcated by member (Hrisha / Shailesh / Preeti) |
| **Transactions** | Manual entry, CSV import, bank-statement import, credit-card-statement import (auto-categorized + de-duplicated) |
| **Analytics** | XIRR, CAGR, sector allocation, asset allocation, historical performance, concentration |
| **Goals** | Emergency fund, masters education, vehicle purchase, retirement — with SIP projections and shortfall alerts |
| **AI Copilot** | Answers about spending, allocation, savings rate, retirement projections, goal planning, concentration, trends — **always grounded in your DB** |
| **Research** | Price, history, fundamentals, news, AI summary, risks & opportunities for any stock/ETF/fund/crypto |
| **Expenses** | Auto-categorization into food, rent, travel, shopping, subscriptions, utilities, healthcare and more |

## Tech stack

- **Next.js 15** (App Router, Server Actions) + **TypeScript**
- **Tailwind CSS** + **shadcn/ui** (Radix primitives)
- **Supabase** — Postgres, Auth, Row Level Security
- **OpenBB Platform** — market data (quotes, history, fundamentals, news)
- **Google Gemini** — AI copilot & research summaries
- **Recharts** — charts
- **Vercel** — hosting + cron

---

## Project structure

```
.
├── supabase/migrations/        # SQL: schema, RLS, seed
│   ├── 0001_initial_schema.sql
│   ├── 0002_rls_policies.sql
│   └── 0003_seed.sql
├── src/
│   ├── app/
│   │   ├── (app)/              # Authenticated shell (sidebar + topbar)
│   │   │   ├── page.tsx        # Dashboard
│   │   │   ├── assets/         # Asset management + server actions
│   │   │   ├── transactions/   # Manual entry + statement import
│   │   │   ├── analytics/      # XIRR / CAGR / allocations
│   │   │   ├── expenses/       # Expense analytics + auto-categorize
│   │   │   ├── goals/          # Goal planning + projections
│   │   │   ├── research/       # Investment research UI
│   │   │   └── copilot/        # AI chat UI
│   │   ├── api/
│   │   │   ├── copilot/        # AI chat endpoint (DB-grounded)
│   │   │   ├── research/       # OpenBB + Gemini research endpoint
│   │   │   └── snapshot/       # Daily net-worth snapshot (cron)
│   │   └── login/              # Single-owner auth + bootstrap
│   ├── components/             # UI primitives, charts, feature components
│   ├── lib/
│   │   ├── supabase/           # client / server / admin / middleware
│   │   ├── finance/            # xirr.ts, metrics.ts (CAGR, SIP, FD)
│   │   ├── gemini.ts           # Gemini wrapper
│   │   ├── openbb.ts           # OpenBB REST client
│   │   ├── csv.ts              # statement parsing
│   │   ├── categorize.ts       # rule + heuristic categorization
│   │   ├── ai-context.ts       # builds the DB grounding context
│   │   └── portfolio.ts        # portfolio aggregation
│   └── types/database.ts       # DB types
├── samples/                    # Example CSVs to test import
├── middleware.ts               # Auth gate + session refresh
└── vercel.json                 # Daily snapshot cron
```

---

## 1. Prerequisites

- Node.js 20+ and npm
- A [Supabase](https://supabase.com) account
- A [Google AI Studio](https://aistudio.google.com/app/apikey) API key (Gemini)
- (Optional but recommended) Python 3.9+ for the OpenBB data API

---

## 2. Supabase setup

1. **Create a project** at https://supabase.com → copy these from
   *Project Settings → API*:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` public key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (server-only secret)

2. **Run the migrations.** Easiest path is the SQL editor:
   - Open *SQL Editor* in the Supabase dashboard
   - Paste and run, in order:
     `0001_initial_schema.sql`, `0002_rls_policies.sql`, `0003_seed.sql`

   Or with the Supabase CLI:
   ```bash
   supabase link --project-ref <your-ref>
   supabase db push     # applies everything in supabase/migrations
   ```

3. **(Optional) Pin the owner email in the DB** so the trigger enforces it:
   ```sql
   alter database postgres set app.owner_email = 'you@example.com';
   ```

The migrations enable Row Level Security on every table and grant full access
only to the `authenticated` role (i.e. the single owner). The `anon` role gets
nothing.

---

## 3. Environment variables

Copy the example file and fill it in:

```bash
cp .env.example .env.local
```

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
OWNER_EMAIL=you@example.com

GEMINI_API_KEY=AIza...
GEMINI_MODEL=gemini-1.5-flash

OPENBB_API_URL=http://127.0.0.1:6900
OPENBB_PAT=

NEXT_PUBLIC_DEFAULT_CURRENCY=INR
CRON_SECRET=<openssl rand -hex 32>
```

---

## 4. Gemini setup

1. Get a key at https://aistudio.google.com/app/apikey
2. Set `GEMINI_API_KEY`. `gemini-1.5-flash` is a great default (fast + cheap);
   use `gemini-1.5-pro` for deeper analysis by setting `GEMINI_MODEL`.

The copilot endpoint (`/api/copilot`) builds a JSON snapshot of your real data
(`src/lib/ai-context.ts`) and injects it as the system prompt **before** every
answer, so responses are grounded in the database rather than guessed.

---

## 5. OpenBB setup (market data)

The app talks to an **OpenBB Platform REST API**. Run one locally:

```bash
pip install "openbb[all]"
openbb-api            # serves http://127.0.0.1:6900
```

Then set `OPENBB_API_URL=http://127.0.0.1:6900`. For richer/authenticated
providers, add an OpenBB Personal Access Token via `OPENBB_PAT`.

For production, host the OpenBB API somewhere reachable (a small VM, Fly.io,
Railway, etc.) and point `OPENBB_API_URL` at it. The app **degrades gracefully**:
if OpenBB is unreachable, research and price-refresh simply return empty data
instead of crashing.

> Default ticker mapping: Indian equities are queried as `SYMBOL.NS` (NSE) and
> crypto as `SYMBOL-USD` on yfinance. Override by entering a fully-qualified
> ticker.

---

## 6. Run locally

```bash
npm install --legacy-peer-deps
npm run dev
```

Open http://localhost:3000:

1. You'll be redirected to `/login`.
2. Click **"First time? Set up the owner account"**, enter `OWNER_EMAIL` and a
   password (≥ 8 chars). This bootstraps the single owner via the service-role
   key and signs you in.
3. Add assets, import a sample statement from `samples/`, set goals, and chat
   with the copilot.

Useful scripts:

```bash
npm run dev        # dev server
npm run build      # production build
npm run start      # run the production build
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
```

### Try the sample imports

Go to **Transactions → Import statement**:
- `samples/sample_bank_statement.csv` → type **Bank statement**
- `samples/sample_credit_card.csv` → type **Credit card statement**

Then visit **Expenses** and click **Auto-categorize** to classify anything
that wasn't matched on import.

---

## 7. Deploy to Vercel

1. Push this repo to GitHub/GitLab.
2. In Vercel, **Import Project**.
3. Add the environment variables from step 3 in
   *Settings → Environment Variables* (Production + Preview):
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
     `SUPABASE_SERVICE_ROLE_KEY`, `OWNER_EMAIL`
   - `GEMINI_API_KEY`, `GEMINI_MODEL`
   - `OPENBB_API_URL`, `OPENBB_PAT`
   - `NEXT_PUBLIC_DEFAULT_CURRENCY`, `CRON_SECRET`
4. Deploy. Vercel auto-detects Next.js — no extra config needed.
5. In Supabase *Authentication → URL Configuration*, add your Vercel domain to
   the allowed redirect/site URLs.

### Daily net-worth snapshots (cron)

`vercel.json` registers a daily cron that calls `/api/snapshot` to record a
net-worth data point (this is what powers the historical performance chart).
The endpoint authorizes via `Authorization: Bearer $CRON_SECRET`. Vercel Cron
automatically includes the project's `CRON_SECRET` — just make sure the env var
is set. You can also trigger a snapshot anytime while signed in:

```bash
curl -X POST https://your-app.vercel.app/api/snapshot \
  -H "Authorization: Bearer $CRON_SECRET"
```

---

## Financial math reference

- **XIRR** (`src/lib/finance/xirr.ts`) — Newton–Raphson with a bisection
  fallback over dated cash flows (buys = outflow, sells/dividends + terminal
  market value = inflow).
- **CAGR / SIP / FD** (`src/lib/finance/metrics.ts`) — compounding helpers used
  by analytics and goal projections.

## Security notes

- The `service_role` key is only ever used in server code
  (`src/lib/supabase/admin.ts`, server actions, route handlers). Never imported
  into client components.
- Every API route re-checks the Supabase session before doing work.
- Single-owner enforcement is layered: middleware redirect → login server
  action email check → `auth.users` insert trigger.

## License

MIT — personal use.
