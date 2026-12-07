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
  separately from P&L. Archive or permanently delete accounts. Optionally
  show the balance total in your own currency too.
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

Three ways to run it, all self-hosted. The [setup guide](docs/SETUP.md) walks
through each one step by step, no coding needed.

| Setup | Trades are stored | Good for |
| --- | --- | --- |
| [Local, on your computer](docs/SETUP.md#local-setup-on-your-computer) | In your browser | The quickest start: `npm install && npm start` |
| [Local, on your own free website](docs/SETUP.md#local-setup-on-your-own-free-website) | In your browser | No terminal: one Deploy button, no database |
| [Synced](docs/SETUP.md#synced-setup) | Your own Supabase database | Using it on several devices, behind a password |

Local setups keep each journal in one browser, so download backups from the
Setup page. A backup also moves a journal from local to synced.

## How to use

The top bar jumps to each part of the page: **Performance**, **Accounts**,
**Prop** and **Journal**. **Setup**, **Share mode**, **Export image** and **Add
trade** sit on the right.

### First run

Open **Setup**. A **Get started** list at the top walks you through it and
disappears when you're done.

1. **Name** your journal (optional).
2. **Accounts:** click **Add account** for each exchange or broker. Give it a
   name, a type (perps, spot, futures, stocks or other) and the balance it
   started with. Click **Save**.
3. Log your first trade with **Add trade**.
4. In a local setup, download a backup (see [Backup](#backup)).

### Logging trades

Click **Add trade** in the top bar.

- **Required:** date, account, asset, scalp or swing, long or short, win, loss
  or break even, risk $ and P&L $.
- **Followed rules:** untick when you broke your plan.
- **Partial close:** tick it when part of the position is still open, and
  enter the % closed.
- **Notes:** free text.
- **Details (optional):** setup name, chart link, entry, stop and exit prices,
  fees (for reference only, P&L stays as you enter it), your emotion, and the
  demons (mistakes) on this trade.

R is P&L divided by risk, so enter a risk amount on every trade you want
counted in R stats.

To change a trade, use **Edit** or **Delete** in the trade log. A deleted
trade can be brought back with **Undo** for a few seconds.

### Performance

- **Account** and range (**90D**, **YTD**, **1Y**, **All**) set what the stats
  and chart cover.
- **Stats:** total return, CAGR and Calmar (after a year of history), Sharpe,
  Sortino, volatility, max drawdown, positive months and correlation to BTC and
  the S&P 500. Ratios are greyed out under 60 days of history.
- **Trading:** win rate (hover it to hide the W/L count), profit factor,
  expectancy in R, and today, this week and this month.
- **Growth of 1 unit:** your returns against BTC and the S&P 500, with
  **Linear** or **Log** scale and a drawdown chart underneath.
- **Monthly returns** and **Performance by month:** every month and year,
  side by side with the benchmarks.

### Accounts

- The balances table shows each account's starting balance, P&L, current
  balance and return, grouped by type, with totals.
- **Deposits & withdrawals:** log money moved in (positive) or out (negative)
  of an account. It changes the balance but never counts as profit or loss.
  **Export CSV** downloads the full list.
- **Edit accounts** opens Setup. Renaming keeps every past trade attached. An
  account with history can be **archived** (hidden from the trade form and
  filters, still counted), then deleted permanently with its trades if you
  want it gone.
- **Currency** in Setup adds a balance total in your own currency, at the
  daily European Central Bank rate.

### Prop firms

Prop accounts are tracked separately and never count in your trading totals.

- **Buy evaluation:** firm, account size, fee, add-ons, date and an optional
  nickname.
- Each evaluation card has **Passed**, **Failed**, **Add cost** (reset,
  add-on, fee or refund) and **Delete**.
- Funded accounts have **Log payout**, **Add cost** and **Close**.
- Failed and closed accounts move to the archive, where they can be reopened.
- The stats show net result, spend, payouts, ROI, pass rate and cost per
  funded account, overall and by firm. **Ledger** lists every transaction.

### Reviewing your trading

- **Calendar:** daily P&L and return. Click a day to filter the trade log to
  it; click again to clear. Days that hit your daily max loss are marked.
- **Breakdown:** results in R by setup, asset, scalp or swing, side, rules,
  emotion, demons, weekday or account. Click a row to filter the trade log to
  that group.
- **Trade log:** filter by account, asset, setup, type, side, result, rules,
  weekday, emotion or demon. **Clear all** resets the filters and **Export
  CSV** downloads the trades shown.
- **Demon finder:** tap a cell each time a demon (mistake) shows up. Eight in a
  row means stop trading for the day. **Reset all** starts over, with Undo.

### Risk rules

Set them in Setup. They warn you and never block a trade.

- **Daily max loss:** once your realized loss across all accounts reaches it
  for the day, a banner tells you to stop.
- **Max scalps per account per day:** the trade form shows how many you've
  taken today.

### Share mode

Turn on **Share mode** in the top bar, or press **Shift+P**. Every dollar
amount is hidden and only percentages and R remain, so screenshots are safe to
post.

### Export image

**Export image** saves any mix of **Performance**, **Account balances** and
**Prop firms** as one PNG. **Hide dollar amounts** is on by default, the same
as share mode. Buttons and links are left out of the image.

### Backup

In **Setup > Backup**:

- **Download backup** saves every trade and setting as one file.
- **Restore from a backup file** only adds: trades already in the journal are
  skipped and nothing is deleted. If the journal already has its own accounts
  or settings, you choose whether to keep them.

A local setup keeps your journal in one browser at one address, so download
backups regularly. Restoring a backup is also how you move from a local setup
to synced.

### Signing in (synced setup)

Sign in with the `AUTH_PASSWORD` you chose during setup. You stay signed in on
that browser for 30 days. If you forget it, see
[Your password](docs/SETUP.md#your-password-synced-setup).

## Security model

- **Synced:** one journal per deployment, protected by a single password
  (`AUTH_PASSWORD`). Sessions are signed cookies (`AUTH_SECRET`), valid for 30
  days. The browser never talks to Supabase: all reads and writes go through
  the `/api` routes, which check the session first. Keep the Supabase keys
  server-side only.
- **Local:** no server and no password. Data stays in the browser's IndexedDB
  for that address. Anyone with access to that browser profile can open it.
- Only environment variables prefixed `PQ_PUBLIC_` are ever built into the
  browser bundle.

## Project structure

```
api/                    Vercel serverless functions
  _lib/                 Shared server code (auth, Supabase); not routed
  auth.ts               Sign in / sign out
  trades.ts             Trade CRUD
  settings.ts           Journal settings (accounts, cash flow, prop firms)
  *-candles.ts          BTC and S&P 500 prices for benchmarks
src/
  app/                  App shell and error boundary
  features/             One folder per product area
    accounts/           Accounts, balances, cash flow
    auth/               Sign-in screen
    backup/             Backup download and restore
    export/             PNG export
    journal/            Page layout and the journal data hook
    onboarding/         Get started checklist
    performance/        Metrics, charts, monthly returns, benchmark sources
    prop/               Prop firm tracking
    settings/           Setup page
    share-mode/         Hide-amounts mode
    trades/             Trade log, form, calendar, breakdown, demons
  lib/                  Data layer (API clients, local IndexedDB store), formatting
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
| `npm start` | Build and open the local setup at http://localhost:4321 |
| `npm run dev:local` | Local setup with hot reload |
| `npm run build:local` | Static build of the local setup |
| `npm run dev` | Synced frontend only (no API). Use `npx vercel dev` for the full app. |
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
