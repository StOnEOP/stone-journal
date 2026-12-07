# Setup guide

PQ Journal is self-hosted: you run your own copy, and your trades stay with
you. Nobody else hosts your journal or sees your data.

## Choose a setup

| | Local, on your computer | Local, on your own free website | Synced |
| --- | --- | --- | --- |
| Where trades are stored | This browser | This browser | Your own database (Supabase) |
| Use it on several devices | No | No, each browser has its own journal | Yes |
| Accounts needed | None | GitHub, Vercel | GitHub, Vercel, Supabase |
| Setup time | 5 minutes | 5 minutes | 15 minutes |
| Password | Not needed: it only runs on your computer | Not needed: each visitor's browser holds only their own journal | Yes |
| Needs | Node.js installed | Nothing | Nothing |

Pick **Local** if you journal on one computer and want the quickest start. Pick
**Synced** if you want your journal on your phone and laptop. You can start
local and move to synced later: download a backup and restore it into the new
setup (see [Moving between setups](#moving-between-setups)).

With either local setup, your journal lives in one browser at one address.
Another browser, a private window, or clearing your browser's site data starts
an empty journal. **Download a backup regularly** from the Setup page.

## Local setup on your computer

1. Install [Node.js](https://nodejs.org) (the LTS version).
2. Download this repository: on GitHub click **Code > Download ZIP** and unzip
   it, or run `git clone https://github.com/polishquant/pq-journal.git`.
3. Open a terminal in the folder and run:
   ```sh
   npm install
   npm start
   ```
4. Your browser opens **http://localhost:4321**. That is your journal.

Next time, run `npm start` again from the same folder. Always use the same
address (`localhost:4321`, not `127.0.0.1:4321`), because the browser keeps
your data per address.

Then follow [First steps](#first-steps).

## Local setup on your own free website

This puts the local version on a free Vercel website of your own, so you can
open it without a terminal. There is no database and no password: each browser
that opens the address gets its own empty journal, and your trades stay in
your browser.

1. Create free [GitHub](https://github.com) and [Vercel](https://vercel.com)
   accounts. Sign up to Vercel with GitHub.
2. Click this button:

   [![Deploy local setup with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fpolishquant%2Fpq-journal&project-name=pq-journal&env=PQ_PUBLIC_LOCAL&envDefaults=%7B%22PQ_PUBLIC_LOCAL%22%3A%22true%22%7D&envDescription=Leave%20this%20as%20true.%20It%20keeps%20your%20journal%20in%20your%20browser%2C%20with%20no%20database.&envLink=https%3A%2F%2Fgithub.com%2Fpolishquant%2Fpq-journal%2Fblob%2Fmain%2Fdocs%2FSETUP.md%23local-setup-on-your-own-free-website)

3. Vercel copies the code to your GitHub. Leave `PQ_PUBLIC_LOCAL` set to
   `true` and click **Deploy**.
4. Open the address Vercel shows (ending in `.vercel.app`) and bookmark it.

Then follow [First steps](#first-steps).

## Synced setup

Your journal runs on your own free Vercel website, with your trades in your own
free Supabase database, behind a password you choose.

### 1. Accounts

Create free [GitHub](https://github.com), [Vercel](https://vercel.com) and
[Supabase](https://supabase.com) accounts. Sign up to Vercel with GitHub.

### 2. Create the database

1. In Supabase, click **New project**. Pick any name, set a database password
   (you won't need it again for this guide) and choose the region closest to
   you. Wait a minute while it starts.
2. Open **SQL Editor** in the left sidebar and click **New query**.
3. Open [`supabase/schema.sql`](../supabase/schema.sql), copy all of it, paste
   it into the editor and click **Run**. You should see "Success. No rows
   returned".
4. Click **Connect** at the top of the project (or open **Project Settings >
   API Keys**) and keep this tab open. You need two values:
   - **Project URL**, like `https://abcdefgh.supabase.co`
   - **Publishable key**, starting with `sb_publishable_`. Older projects show
     an **anon** key instead (a long value starting with `eyJ`). Either works.

Don't use the **secret** key. PQ Journal doesn't need it.

### 3. Put it online

1. Click this button:

   [![Deploy synced setup with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fpolishquant%2Fpq-journal&project-name=pq-journal&env=SUPABASE_URL,SUPABASE_ANON_KEY,AUTH_PASSWORD,AUTH_SECRET&envDescription=Your%20Supabase%20project%20URL%20and%20key%2C%20the%20password%20you%20will%20sign%20in%20with%2C%20and%20a%20long%20random%20secret.&envLink=https%3A%2F%2Fgithub.com%2Fpolishquant%2Fpq-journal%2Fblob%2Fmain%2Fdocs%2FSETUP.md%233-put-it-online)

2. Vercel copies the code to your GitHub and asks for four values:

   | Name | Value |
   | --- | --- |
   | `SUPABASE_URL` | The Project URL from step 2 |
   | `SUPABASE_ANON_KEY` | The publishable (or anon) key from step 2 |
   | `AUTH_PASSWORD` | The password you will sign in with |
   | `AUTH_SECRET` | A long random string, at least 32 characters |

   For `AUTH_SECRET`, use a password manager's generator or any long random
   text. You never type it again. In a terminal, `openssl rand -hex 32` makes
   one.

3. Click **Deploy** and wait about a minute.
4. Open the address Vercel shows (ending in `.vercel.app`) and sign in with
   your `AUTH_PASSWORD`.

Then follow [First steps](#first-steps).

## First steps

Open **Setup** in the top bar. A **Get started** list at the top of that page
walks you through these, and disappears when you're done:

1. Name your journal and add each exchange or broker you trade on, with its
   type and starting balance. Click **Save**.
2. Log your first trade with **Add trade**. Performance, balances and trade
   review fill in from there.
3. **Local setups only:** download a backup.

## S&P 500 benchmark

Performance compares your returns with BTC and the S&P 500. BTC prices come
from Hyperliquid and need no setup. The S&P 500 needs a price source:

**Synced setup.** It works out of the box: prices come from Yahoo Finance, with
no key. That source is unofficial and can stop working without notice. For a
steadier source, use OANDA:

1. Open a free practice (demo) account at [OANDA](https://www.oanda.com).
2. In OANDA's account settings, generate an API token.
3. In Vercel, open your project, go to **Settings > Environment Variables**,
   and add `OANDA_API_TOKEN` with the token.
4. Redeploy: **Deployments**, the three dots on the latest one, **Redeploy**.

**Local setups.** A browser can't read Yahoo Finance directly, so the local
version uses [Twelve Data](https://twelvedata.com), which has a free plan:

1. Sign up for the free plan at twelvedata.com.
2. Copy your API key from the Twelve Data dashboard.
3. In PQ Journal, open **Setup > S&P 500 comparison**, paste the key and
   click **Save key**, then reload the page.

The local version tracks the S&P 500 through **SPY**, the fund that follows the
index, so it is labelled SPY. The key is saved in that browser only and is
never included in backups.

## Moving between setups

1. In the old setup, open **Setup > Backup** and click **Download backup**.
2. In the new setup, open **Setup > Backup**, click **Restore from a backup
   file** and pick the file.

Restoring only adds. Trades already in the journal are skipped, and nothing is
deleted. If the new journal already has its own accounts, you choose whether to
keep them or use the backup's.

## Getting updates

**Setups on Vercel.** The Deploy buttons make a standalone copy of the code
in your GitHub, which GitHub can't update for you. If you want one-click
updates, set up with a fork instead: click **Fork** on this repository, then
in Vercel click **Add New > Project**, pick your fork, and add the same
environment variables the button asks for. After that, updating is: open your
fork on GitHub, click **Sync fork**, and Vercel redeploys on its own.

If the release notes mention a database change, run the named file from
`supabase/migrations/` in the Supabase SQL Editor, the same way as
`schema.sql`.

**Local setup on your computer.** Download the new version into the same
folder (or `git pull`), then run `npm install` and `npm start`. Your data is
in the browser, not the folder, so it is kept.

## Changing your password (synced)

In Vercel, go to **Settings > Environment Variables**, edit `AUTH_PASSWORD`,
then redeploy. To also sign out every device, change `AUTH_SECRET` at the same
time.

## Troubleshooting

**My local journal is empty.** Check the address: it must match the one you
used before, in the same browser, outside a private window. If the browser's
site data was cleared, restore your latest backup.

**Safari.** Safari can clear a website's stored data when you haven't visited
it for about a week. For a local setup, Chrome, Edge, Firefox or Brave are
safer choices. In any browser, keep backups.

**"Wrong password" when the password is right.** Environment variables only
apply to deployments made after you set them. Redeploy and try again.

**Signed in, but trades won't save.** Check `SUPABASE_URL` and
`SUPABASE_ANON_KEY` for typos or extra spaces, and that `schema.sql` ran
without errors. Running it again is safe.

**The synced journal failed after a quiet week.** Supabase can pause free
projects after about a week without activity. Open the project in Supabase and
restore it. Your data is kept.

**S&P 500 shows "Data unavailable".** In the synced setup, Yahoo Finance may be
down or blocking requests: add an OANDA token (above). In a local setup, check
the Twelve Data key on the Setup page.

## For developers

```sh
git clone https://github.com/polishquant/pq-journal.git
cd pq-journal
npm install
npm run dev:local        # local setup with hot reload, http://localhost:4321
cp .env.example .env.local && npx vercel dev   # synced setup with the API
npm run check            # typecheck, lint and tests
```
