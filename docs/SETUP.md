# Setup guide

This guide gets your own copy of PQ Journal online in about 15 minutes. No
coding is needed: you click through three websites and paste a few values.

You will end up with:

- your own private website for the journal (for example
  `your-journal.vercel.app`), protected by a password you choose
- your own database that holds your trades, which only your copy can reach

Everything used here has a free plan.

## What you need

- A [GitHub](https://github.com) account, to hold your copy of the code
- A [Supabase](https://supabase.com) account, for the database
- A [Vercel](https://vercel.com) account, to run the website. Sign up with
  your GitHub account so the two are connected.

## 1. Copy the code to your GitHub

1. Open the PQ Journal repository on GitHub.
2. Click **Fork** (top right), then **Create fork**.

You now have your own copy under your GitHub account. You can keep it public
or make it private in its settings; your trades never go into it either way.

## 2. Create the database

1. In Supabase, click **New project**. Pick any name, set a database password
   (you won't need it again for this guide) and choose the region closest to
   you. Wait a minute while it starts.
2. Open **SQL Editor** in the left sidebar and click **New query**.
3. Open [`supabase/schema.sql`](../supabase/schema.sql) from your copy on
   GitHub, copy all of it, paste it into the editor and click **Run**. You
   should see "Success. No rows returned".
4. Click **Connect** at the top of the project (or go to **Project Settings >
   API Keys**) and keep this tab open. You need two values from it:
   - **Project URL**, which looks like `https://abcdefgh.supabase.co`
   - **Publishable key**, which starts with `sb_publishable_`. An older
     project may show an **anon** key instead (a long value starting with
     `eyJ`). Either works.

Do not use the **secret** key. PQ Journal doesn't need it.

## 3. Put the website online

1. In Vercel, click **Add New > Project** and pick your `pq-journal` fork.
2. Leave the build settings as they are. Vercel detects them.
3. Open **Environment Variables** and add these four:

   | Name | Value |
   | --- | --- |
   | `SUPABASE_URL` | The Project URL from step 2 |
   | `SUPABASE_ANON_KEY` | The publishable (or anon) key from step 2 |
   | `AUTH_PASSWORD` | The password you will use to sign in to your journal |
   | `AUTH_SECRET` | A long random string, at least 32 characters |

   For `AUTH_SECRET`, use a password manager's generator or any long random
   text. You never type it again. If you have a terminal,
   `openssl rand -hex 32` makes one.

4. Click **Deploy** and wait about a minute.
5. Open the site address Vercel shows (ending in `.vercel.app`) and sign in
   with your `AUTH_PASSWORD`.

## 4. Set up your journal

1. Click **Settings**.
2. Give your journal a name (or keep "PQ Journal").
3. Add each exchange or broker you trade on, with its type and the balance it
   started with.
4. Go back and click **Add trade** to log your first trade.

Performance, balances and the trade review fill in as you log trades.

## Optional: S&P 500 benchmark

BTC works out of the box. To also compare against the S&P 500, create a free
[OANDA](https://www.oanda.com) practice account, generate an API token in its
account settings, and add it in Vercel as `OANDA_API_TOKEN` (**Settings >
Environment Variables**). Then redeploy (**Deployments**, the three dots on
the latest one, **Redeploy**).

## Getting updates

When a new version comes out, open your fork on GitHub and click **Sync
fork**. Vercel redeploys on its own. If the release notes mention a database
change, run the file they name from `supabase/migrations/` in the Supabase
SQL Editor, the same way as step 2.

## Changing your password

In Vercel, go to **Settings > Environment Variables**, edit `AUTH_PASSWORD`,
then redeploy. To also sign out every device, change `AUTH_SECRET` at the same
time.

## Troubleshooting

**"Wrong password" when the password is right.** Environment variables only
apply to deployments made after you add them. Redeploy and try again.

**Signed in, but trades won't save.** Check `SUPABASE_URL` and
`SUPABASE_ANON_KEY` for typos or extra spaces, and make sure step 2.3 ran
without errors. Running `schema.sql` again is safe.

**The journal was slow or failed after a quiet week.** Supabase can pause free
projects after about a week without activity. Open the project in Supabase and
click **Restore**. Your data is kept.

**SPX shows "Data unavailable".** `OANDA_API_TOKEN` isn't set. That's fine if
you don't need the S&P 500 comparison.

## Running it on your own computer

For development, or to try changes before deploying:

```sh
git clone https://github.com/<your-username>/pq-journal.git
cd pq-journal
npm install
cp .env.example .env.local   # then fill in the same four values
npx vercel dev
```

Open the address it prints. `npm run check` runs the typecheck, lint and
tests.
