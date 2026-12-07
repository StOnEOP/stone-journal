# PQ Journal

A self-hosted trading journal. Log trades across any exchange or broker and see
time-weighted performance against BTC and the S&P 500, account balances, prop
firm results, and where your edge comes from.

Free and open source. You run your own copy, so your data stays in your own
database.

![PQ Journal with share mode on: performance against BTC and the S&P 500, account balances and prop firms](docs/screenshot.png)

**[Set up your own copy in about 15 minutes →](docs/SETUP.md)**

## Features

- **Performance:** time-weighted return, Sharpe, Sortino, volatility, max
  drawdown, CAGR and Calmar (after a year), correlation to BTC and SPX, growth
  and drawdown chart, monthly and yearly returns.
- **Trading stats:** win rate, profit factor, expectancy in R, today, this week
  and this month.
- **Accounts:** add the exchanges and brokers you use (perps, spot, futures,
  stocks). Balances group by type with deposits and withdrawals tracked
  separately from P&L. Archive or permanently delete accounts.
- **Prop firms:** evaluations, pass rate, payouts and ROI, kept out of your
  trading totals.
- **Trade review:** trade log with filters, calendar, breakdown by setup, asset,
  side, emotion, mistakes and more, plus a demon (mistake) tracker.
- **Share mode:** hides every dollar amount (Shift+P) so screenshots show only
  percentages and R.
- **Export:** CSV for trades and cash flow, and a PNG image of any sections.

## Stack

React 19, TypeScript, Vite, Tailwind CSS 4, Vercel serverless functions,
Supabase (Postgres). Charts by lightweight-charts. Tests with Vitest.

## Setup

The [setup guide](docs/SETUP.md) walks through it step by step, no coding
needed. In short:

1. Fork this repo.
2. Create a free [Supabase](https://supabase.com) project and run
   [`supabase/schema.sql`](supabase/schema.sql) in its SQL editor.
3. Import the fork in [Vercel](https://vercel.com) with four environment
   variables (see [`.env.example`](.env.example)) and deploy.
4. Sign in, open Settings, and add the accounts you trade on.

To run it locally: `npm install`, copy `.env.example` to `.env.local`, then
`npx vercel dev`.

## Security model

- One journal per deployment, protected by a single password (`AUTH_PASSWORD`).
  Sessions are signed cookies (`AUTH_SECRET`), valid for 30 days.
- The browser never talks to Supabase. All reads and writes go through the
  `/api` routes, which check the session first. Keep the Supabase keys
  server-side only and never prefix them with `VITE_`.

## Project structure

```
api/                    Vercel serverless functions
  _lib/                 Shared server code (auth, Supabase); not routed
  auth.ts               Sign in / sign out
  trades.ts             Trade CRUD
  settings.ts           Journal settings (accounts, cash flow, prop firms)
  *-candles.ts          BTC and SPX prices for benchmarks
src/
  app/                  App shell and error boundary
  features/             One folder per product area
    accounts/           Accounts, balances, cash flow
    auth/               Sign-in screen
    export/             PNG export
    journal/            Page layout and the journal data hook
    performance/        Metrics, charts, monthly returns
    prop/               Prop firm tracking
    settings/           Settings tab
    share-mode/         Hide-amounts mode
    trades/             Trade log, form, calendar, breakdown, demons
  lib/                  API clients, formatting, storage
  types/                Shared domain types
  ui/                   Design system primitives
  styles/               Tailwind theme and global styles
docs/                   Setup guide and screenshot
supabase/
  schema.sql            Full database schema
  migrations/           Incremental changes for existing databases
```

Tests sit next to the code they cover (`*.test.ts`).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Frontend only (no API). Use `npx vercel dev` for the full app. |
| `npm run build` | Typecheck and production build |
| `npm run check` | Typecheck, lint and test |
| `npm test` | Run the test suite |

## How returns are calculated

Returns are time-weighted on realized P&L. Each day's return is that day's P&L
divided by the capital available that day (previous close plus same-day
deposits), and days compound. Deposits and withdrawals never count as gains or
losses. Every calendar day counts, non-trading days are 0%, ratios annualize
over 365 days with a 0% risk-free rate, and are greyed out under 60 days of
history.

## License

[MIT](LICENSE)
