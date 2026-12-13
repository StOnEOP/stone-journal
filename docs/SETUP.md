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
| Password | Not needed: it only runs on your computer | Not needed: each visitor's browser holds only their own journal | Yes, one you choose during setup |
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
4. Keep this tab open. You need two values:
   - **Project URL**: on the project's home page, under its name, with a
     **Copy** button. It looks like `https://abcdefgh.supabase.co`.
   - **Publishable key**: in **Project Settings > API Keys**, starting with
     `sb_publishable_`. (Older projects also list a legacy **anon** key
     starting with `eyJ`; it works too, but Supabase is retiring those.)

Don't use the **secret** key. PQ Journal doesn't need it.

### 3. Put it online

1. Click this button:

   [![Deploy synced setup with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fpolishquant%2Fpq-journal&project-name=pq-journal&env=SUPABASE_URL,SUPABASE_ANON_KEY,AUTH_PASSWORD,AUTH_SECRET&envDescription=Your%20Supabase%20project%20URL%20and%20key%2C%20the%20password%20you%20will%20sign%20in%20with%2C%20and%20a%20long%20random%20secret.&envLink=https%3A%2F%2Fgithub.com%2Fpolishquant%2Fpq-journal%2Fblob%2Fmain%2Fdocs%2FSETUP.md%233-put-it-online)

2. Vercel copies the code to your GitHub and asks for four values:

   | Name | Value |
   | --- | --- |
   | `SUPABASE_URL` | The Project URL from step 2 |
   | `SUPABASE_ANON_KEY` | The publishable key from step 2 |
   | `AUTH_PASSWORD` | **A password you make up now.** You'll type it to open your journal. |
   | `AUTH_SECRET` | A long random string, at least 32 characters. You never type it again. |

   **Your password:** there is no sign-up screen. Whatever you put in
   `AUTH_PASSWORD` here *is* your journal's password. Save it in your password
   manager before you click Deploy. See [Your password](#your-password-synced-setup)
   if you forget it.

   For `AUTH_SECRET`, use a password manager's generator or any long random
   text. In a terminal, `openssl rand -hex 32` makes one.

3. Click **Deploy** and wait about a minute.
4. Open the address Vercel shows (ending in `.vercel.app`) and sign in with
   your `AUTH_PASSWORD`.

Then follow [First steps](#first-steps).

## First steps

Open **Setup** in the top bar. A **Get started** list at the top of that page
walks you through these, and disappears when you're done:

1. Name your journal and add each exchange or broker you trade on, with its
   type and starting balance. If you think in a currency other than USD, pick
   it under **Currency** to see your balance total in it too. Click **Save**.
2. Log your first trade with **Add trade**. Performance, balances and trade
   review fill in from there.
3. **Local setups only:** download a backup.

## S&P 500 benchmark

Performance compares your returns with BTC and the S&P 500. Both work out of
the box in every setup, with no keys or accounts:

- **BTC** prices come from Hyperliquid.
- **S&P 500** prices come from Yahoo Finance, fetched by your own copy (the
  Vercel function, or the small server `npm start` runs). Yahoo Finance is
  free but unofficial, so it can change or stop working without notice.

**Optional, synced setup only: a steadier S&P 500 source.** If Yahoo Finance
stops working for you, use OANDA instead:

1. Open a free practice (demo) account at [OANDA](https://www.oanda.com).
2. In OANDA's account settings, generate an API token.
3. In Vercel, open your project, go to **Settings > Environment Variables**,
   and add `OANDA_API_TOKEN` with the token.
4. Redeploy: **Deployments**, the three dots on the latest one, **Redeploy**.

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

## Your password (synced setup)

You choose it yourself: it's the `AUTH_PASSWORD` value you entered when you
deployed. Nobody else has it, and there is no account or email reset.

**Forgot it, or want to change it?** In Vercel, open your project, go to
**Settings > Environment Variables**, and look at or edit `AUTH_PASSWORD`. Then
redeploy (**Deployments**, the three dots on the latest one, **Redeploy**). To
also sign out every device, change `AUTH_SECRET` at the same time.

Signing in keeps you signed in on that browser for 30 days.

The local setups have no password.

## Troubleshooting

**My local journal is empty.** Check the address: it must match the one you
used before, in the same browser, outside a private window. If the browser's
site data was cleared, restore your latest backup.

**Safari.** Safari can clear a website's stored data when you haven't visited
it for about a week. For a local setup, Chrome, Edge, Firefox or Brave are
safer choices. In any browser, keep backups.

**"Wrong password" when the password is right.** Environment variables only
apply to deployments made after you set them. Redeploy and try again. Check
for a space at the start or end of `AUTH_PASSWORD` in Vercel.

**"No password is set up for this journal yet".** `AUTH_PASSWORD` is missing in
Vercel. Add it under **Settings > Environment Variables**, then redeploy.

**Signed in, but trades won't save.** Check `SUPABASE_URL` and
`SUPABASE_ANON_KEY` for typos or extra spaces, and that `schema.sql` ran
without errors. Running it again is safe.

**The synced journal failed after a quiet week.** Supabase can pause free
projects after about a week without activity. Open the project in Supabase and
restore it. Your data is kept.

**S&P 500 shows "Data unavailable".** Yahoo Finance may be down or blocking
requests. It usually comes back on its own. In the synced setup you can add an
OANDA token instead (see [S&P 500 benchmark](#sp-500-benchmark)).

## For developers

```sh
git clone https://github.com/polishquant/pq-journal.git
cd pq-journal
npm install
npm run dev:local        # local setup with hot reload, http://localhost:4321
cp .env.example .env.local && npx vercel dev   # synced setup with the API
npm run check            # typecheck, lint and tests
```

## Board deploy (this fork)

This fork also runs the synced setup on a home server (a Radxa Dragon Q8B)
instead of Vercel and Supabase. Everything board-only lives in `deploy/board/`:
the server, `Dockerfile`, `compose.yaml` (app, PostgREST, Postgres 17 and a
nightly backup), the first-init script `init-db.sh`, the backup script
`backup.sh`, and `.env.example`. The app is published
only on `127.0.0.1:3300`; PostgREST and Postgres publish no port.

### Files on the board

The stack lives in `/opt/apps/pq-journal/`:

```
/opt/apps/pq-journal/
  compose.yaml     # copy of deploy/board/compose.yaml
  init-db.sh       # copy of deploy/board/init-db.sh
  backup.sh        # copy of deploy/board/backup.sh
  backups/         # nightly dumps, created by the backup service
  supabase/        # copy of the repo's supabase/ (schema.sql and migrations/)
  .env             # secrets, mode 600, never committed
```

`init-db.sh` and `supabase/` are read only on the first start with an empty
database volume (`pq-journal-db`). It creates the `anon` and `authenticator`
roles, then runs `schema.sql` and every file in `supabase/migrations/` in name
order. Later migrations are applied by hand.

### Create `.env`

Copy `deploy/board/.env.example` to `.env` next to `compose.yaml` and fill in
each key:

| Key | Value |
| --- | --- |
| `AUTH_PASSWORD` | A password you choose. If it contains `$`, wrap it in single quotes. |
| `AUTH_SECRET` | `openssl rand -hex 32` |
| `POSTGRES_PASSWORD` | `openssl rand -hex 24` |
| `AUTHENTICATOR_PASSWORD` | `openssl rand -hex 24` |
| `OANDA_API_TOKEN` | Optional, see [S&P 500 benchmark](#sp-500-benchmark). |
| `PQ_SUPABASE_DIR` | `./supabase` on the board. Leave it unset in the repo. |

```sh
cd /opt/apps/pq-journal
cp .env.example .env     # or paste the file's contents
chmod 600 .env
openssl rand -hex 32     # paste as AUTH_SECRET
openssl rand -hex 24     # paste as POSTGRES_PASSWORD
openssl rand -hex 24     # paste as AUTHENTICATOR_PASSWORD
docker compose up -d
```

Compose reads `.env` only to fill in `${VAR}` values in `compose.yaml`, and
each service gets only the keys it needs. `docker compose config` fails with a
clear message if a required key is missing.

### First-time setup on the board

The journal is reachable only through Tailscale, at
`https://journal.<tailnet>.ts.net/`. That name belongs to a **Tailscale
Service** (`svc:journal`) that the board hosts, not to the board itself, so
other apps on the board can get their own names later. Nothing listens on the
LAN.

1. **Tailscale.** Install it on the board as a host package from Tailscale's
   apt repo, at a current release: Services need 1.86 or later, and 1.94.1
   or later is recommended. `tailscale version` shows it.

   ```sh
   curl -fsSL https://tailscale.com/install.sh | sh   # adds the apt repo and installs
   ```

   Install Tailscale on the PC and the phone too, and sign them in with your
   account.
2. **Tag for the board.** A Service host must join under a tag, not your
   user account, and the tag must be in the saved policy first. Otherwise the
   join fails with "requested tags [tag:apps] are invalid or not permitted".
   In the admin console (login.tailscale.com), open **Access controls >
   JSON editor**, add this at the top level, then save:

   ```json
   "tagOwners": {
     "tag:apps": ["autogroup:admin"]
   },
   ```

   **Access controls > Definitions** has a Tags section that does the same.
3. **Join the board under that tag.** Over LAN SSH:

   ```sh
   sudo tailscale up --advertise-tags=tag:apps   # opens a login link
   ```

   If an earlier attempt failed, add `--force-reauth`. On the Machines page the board should show `tag:apps` and no user.
4. **DNS.** In the admin console under **DNS**, turn on **MagicDNS** and **HTTPS
   Certificates**.
5. **Define the Service.** In the admin console, open **Services > Advertise >
   Define a Service**. Name `journal`, endpoint `tcp:443`.
6. **Let your devices reach it.** Add this entry to the policy's `grants`
   list (create the list if the policy has none):

   ```json
   { "src": ["autogroup:member"], "dst": ["svc:journal"], "ip": ["443"] }
   ```
7. **Files.** Create `/opt/apps/pq-journal/` owned by `radxa`, and copy
   `compose.yaml`, `init-db.sh`, `backup.sh` and `supabase/` into it from the
   repo (see [Files on the board](#files-on-the-board)). Create `.env` as
   above, with `PQ_SUPABASE_DIR=./supabase`, mode `600`.
8. **Start.** `apps-update` pulls `ghcr.io/stoneop/stone-journal:main` and
   brings the stack up, or start it now with `docker compose up -d`.
   `docker compose ps` should show `app`, `postgrest`, `db` (healthy) and
   `backup`.
9. **Host the Service.** On the board:

   ```sh
   sudo tailscale serve --service=svc:journal --https=443 127.0.0.1:3300
   ```

   It runs in the background, and tailscaled keeps the setting across
   reboots. Until you approve the board it reports that admin approval is
   needed: on the Services page, open `journal` and **Approve** the board
   under *Service hosts*. The Service should then show as Connected.
   `tailscale serve status` on the board shows the setting.
10. **Move your data in.** In the old browser, download a backup from the
    Setup page. Open `https://journal.<tailnet>.ts.net/`, log in, and restore
    it on the Setup page.

The Service name and tailnet name appear in public Certificate Transparency
logs, like machine names do. They resolve only inside the tailnet.

### Tailscale key expiry

A device tagged when it first signs in gets key expiry turned off, so the
board should not drop off the tailnet on its own. The Machines page shows
"Expiry disabled" for it.

If it shows an expiry date instead (for example, the board was signed in as
your user before it was tagged), open the board's **…** menu on the Machines
page and choose **Disable key expiry**. If the key has already expired, the
stack keeps running and no data is lost: over LAN SSH, run
`sudo tailscale up --advertise-tags=tag:apps --force-reauth` and open the
login link. The Service setting survives re-authentication; check with
`tailscale serve status`.

### Try it on a PC first

From the repo root, with Docker running and `deploy/board/.env` created as
above (leave `PQ_SUPABASE_DIR` unset):

```sh
docker build -f deploy/board/Dockerfile -t ghcr.io/stoneop/stone-journal:main .
docker compose -f deploy/board/compose.yaml up -d
```

Open `http://127.0.0.1:3300`. To start over with an empty database, run
`docker compose -f deploy/board/compose.yaml down` and
`docker volume rm pq-journal-db`.

### Updates

Shipping is a push to the fork's `main`. The `check` workflow runs
`npm run check` and the board tests; only if it passes does the `image`
workflow build the arm64 image and push `ghcr.io/stoneop/stone-journal:main`
and `:<commit sha>` to private GHCR. The board's `apps-update` timer runs
every 5 minutes, pulls, and restarts whatever changed, so a push reaches the
board within about 5 minutes. Both workflows run only on this fork.

The routine for taking upstream changes:

1. Merge upstream into the fork's `main` locally.
2. Work through the [after-merge checklist](#after-merge-checklist), including
   any new migrations.
3. Push `main`.
4. CI builds the image, and the board picks it up within about 5 minutes.

`apps-update` only pulls images. If the merge or a fork change touched
`deploy/board/compose.yaml` or `init-db.sh`, copy the new file to
`/opt/apps/pq-journal/` yourself.

### After-merge checklist

Upstream changes can merge cleanly and still break the board. After merging,
check the diff for:

- A Supabase service other than `/rest/v1` (auth, storage). PostgREST only
  serves `/rest/v1`.
- Changes to how `api/_lib/supabase.ts` builds URLs. The board tests catch a
  broken `/rest/v1` rewrite.
- Vercel-only features: the Edge runtime, `rewrites`, per-function config.
- A new npm runtime dependency in a handler. The runtime image has no
  `node_modules`, so it would need adding to the board `Dockerfile`.
- A `vercel.json` header `source` other than `/(.*)`. The board server refuses
  to start on it.
- New files under `supabase/migrations/`. Apply each one on the board by hand,
  **before pushing the merge**, so new code never runs against a missing
  column:

  ```sh
  ssh q8b 'cd /opt/apps/pq-journal && docker compose exec -T db psql -U postgres -v ON_ERROR_STOP=1' < supabase/migrations/<file>.sql
  ```

  This is safe ahead of the code because upstream migrations are additive and
  idempotent, and the old code ignores new columns. Also copy the file into
  `/opt/apps/pq-journal/supabase/migrations/`, so a fresh database gets it on
  first start.

### Pause updates

To stop `apps-update` from pulling and restarting the journal, for example
while testing something on the board:

```sh
touch /opt/apps/pq-journal/.no-auto-update
```

Delete the file to resume; the next timer run pulls the latest `:main`.

### Roll back

Every image is also tagged with its commit, so a bad release can be undone by
pinning an older one. In `/opt/apps/pq-journal/compose.yaml`, change the app's
image from `ghcr.io/stoneop/stone-journal:main` to
`ghcr.io/stoneop/stone-journal:<commit sha>` (the full sha of a good commit on
`main`), then run `docker compose up -d`. `apps-update` keeps pulling the
pinned tag, which never changes, so the board stays there.

When a fixed `main` is built, set the image back to `:main`. Rolling back the
code doesn't undo migrations; restore a backup for that.

### Change the database passwords

The `POSTGRES_PASSWORD` and `AUTHENTICATOR_PASSWORD` values in `.env` are only
used to create the database on first start. After that, the passwords live in
Postgres, so a rotation changes both places. In `/opt/apps/pq-journal`:

1. Generate a new value with `openssl rand -hex 24`.
2. Set it in Postgres. Inside the `db` container, `psql` signs in as `postgres`
   without a password:

   ```sh
   docker compose exec -T db psql -U postgres -v ON_ERROR_STOP=1 -v pw=NEW_VALUE <<'SQL'
   alter role authenticator password :'pw';
   SQL
   ```

   For the superuser, use `alter role postgres password :'pw';` instead.
3. Put the same value in `.env` (`AUTHENTICATOR_PASSWORD` or
   `POSTGRES_PASSWORD`).
4. Run `docker compose up -d`. Compose recreates the services whose settings
   changed, so PostgREST reconnects with the new password and the backup
   service dumps with the new superuser password. Data is kept in the volume.

### Change the journal password

Change `AUTH_PASSWORD` in `.env`, and change `AUTH_SECRET` at the same time
(`openssl rand -hex 32`). Changing only the password leaves every existing
sign-in valid for up to 30 days; a new secret signs out every device. Then run
`docker compose up -d`.

### Lost `.env`

Nothing in `.env` is needed to read the data, so a lost file is recoverable
without a backup:

1. Create a new `.env` with fresh values for every key, as in
   [Create `.env`](#create-env). A new `AUTH_PASSWORD` and `AUTH_SECRET` just
   sign out every device.
2. Set the two new database passwords in Postgres, which still has the old
   ones. `psql` inside the `db` container needs no password:

   ```sh
   docker compose exec -T db psql -U postgres -v ON_ERROR_STOP=1 \
     -v authenticator_pw=NEW_AUTHENTICATOR_PASSWORD -v postgres_pw=NEW_POSTGRES_PASSWORD <<'SQL'
   alter role authenticator password :'authenticator_pw';
   alter role postgres password :'postgres_pw';
   SQL
   ```

   If the `db` container isn't running, start it alone first with
   `docker compose up -d db`.
3. Run `docker compose up -d`.

If you used an OANDA token, create a new one in your OANDA account.

### Backups and restore

The `backup` service dumps the database every night at 03:00 Lisbon time with
`pg_dump -Fc`. Dumps land in `/opt/apps/pq-journal/backups/` as
`pq-journal-YYYY-MM-DD.dump`, and only the newest 30 are kept. A failed dump
leaves the existing ones alone and shows in `docker compose logs backup`. The
dumps sit on the same disk as the database, so copy them elsewhere if you want
them to survive a disk failure. Each dump is owned by root with mode 600, so
reading one on the host (to copy it, say) needs `sudo`; the commands below read
them inside containers, which run as root, and need no `sudo`.

All commands below run in `/opt/apps/pq-journal`.

**Dump now.** This writes (or replaces) today's dump and prunes to 30:

```sh
docker compose exec backup bash /pq-journal/backup.sh once
```

**Restore a dump.** Stop the services that use the database, restore, then
start them again. Pick the dump to restore from `ls backups/`:

```sh
docker compose stop app postgrest
docker compose exec -T backup pg_restore --clean --if-exists --single-transaction \
  -d postgres /backups/pq-journal-YYYY-MM-DD.dump
docker compose start postgrest app
```

`--single-transaction` means a failed restore changes nothing.

**Recover onto a fresh volume** (the `pq-journal-db` volume was lost or
removed). The dumps don't contain the `anon` and `authenticator` roles, so let
`init-db.sh` create them first:

1. Run `docker compose up -d` and wait until `docker compose ps` shows `db` as
   healthy. The first start runs `init-db.sh` and creates an empty schema.
2. Restore the newest dump as above (stop `app` and `postgrest`,
   `pg_restore`, start them again).

**Restore drill.** Check that the newest dump actually restores, without
touching the live database. Take a fresh dump first so the counts can match:

```sh
docker compose exec backup bash /pq-journal/backup.sh once
newest=$(ls backups/pq-journal-*.dump | tail -n 1)
docker run -d --name pq-restore-drill -e POSTGRES_PASSWORD=drill \
  -v "$PWD/backups:/backups:ro" postgres:17
until docker exec pq-restore-drill pg_isready -q -h 127.0.0.1 -U postgres; do sleep 1; done
docker exec pq-restore-drill psql -U postgres -v ON_ERROR_STOP=1 \
  -c 'create role anon nologin' -c 'create role authenticator login noinherit'
docker exec pq-restore-drill pg_restore -U postgres -d postgres \
  --clean --if-exists --single-transaction "/backups/${newest##*/}"
docker exec pq-restore-drill psql -U postgres -tAc 'select count(*) from trades'
docker compose exec -T db psql -U postgres -tAc 'select count(*) from trades'
docker rm -f pq-restore-drill
```

The two counts should be the same. The throwaway container needs the two roles
because the dump grants to them.
