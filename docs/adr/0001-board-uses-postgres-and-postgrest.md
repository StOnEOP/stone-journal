# The board deploy runs Postgres + PostgREST, not a database driver in the handlers

The self-hosted deploy on the Radxa board stores data in `postgres:17` behind a standalone PostgREST container, and points `SUPABASE_URL` at it. The `api/` handlers already speak PostgREST (Supabase's REST layer is PostgREST), so they run unchanged on both the Vercel + Supabase deploy and the board, which keeps this fork cheap to merge with upstream. A board-only init script creates the `anon` and `authenticator` roles that Supabase normally provides; `supabase/schema.sql` and its migrations are reused as-is.

## Considered Options

- **Postgres with a `pg` driver behind a storage interface:** one container fewer, but every handler would need a second storage implementation and the fork would drift from upstream.
- **SQLite via `node:sqlite`:** simplest backups, but needs its own schema (no `uuid`, `text[]`, `jsonb`, `timestamptz`) plus type conversion, and the same storage interface.
- **Self-hosted Supabase:** ruled out as too heavy; PostgREST alone is the only piece the handlers use.

## Consequences

- PostgREST runs with no JWT secret and is reachable only on the Compose internal network; the journal password remains the only gate. `SUPABASE_ANON_KEY` holds a non-JWT placeholder so the config check passes.
- New upstream migrations are applied to the board by hand with `psql`, as they are in the Supabase SQL editor.
