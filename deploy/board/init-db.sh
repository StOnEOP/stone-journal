#!/usr/bin/env bash
# Board-only first init of an empty pq-journal-db volume. The postgres image runs
# this once from /docker-entrypoint-initdb.d, and never again once the volume has data.
#
# 1. Create the roles Supabase normally provides: anon (what PostgREST runs queries as)
#    and authenticator (what PostgREST logs in as), with AUTHENTICATOR_PASSWORD.
# 2. Run supabase/schema.sql, then every supabase/migrations/*.sql in name order.
#    They are mounted read-only at /pq-journal/supabase and run unchanged.
#
# This is one script rather than separate initdb files because the image does
# not descend into subfolders, and the roles must exist before schema.sql grants to anon.
# No `set -u`/`exit` here: the image sources the script when it isn't executable.
set -e
: "${AUTHENTICATOR_PASSWORD:?AUTHENTICATOR_PASSWORD must be set for the first init}"

pq_psql() {
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" "$@"
}

echo "pq-journal: creating roles anon and authenticator"
pq_psql -v authenticator_password="$AUTHENTICATOR_PASSWORD" <<'SQL'
create role anon nologin;
create role authenticator login noinherit password :'authenticator_password';
grant anon to authenticator;
SQL

echo "pq-journal: running schema.sql"
pq_psql -f /pq-journal/supabase/schema.sql

for migration in /pq-journal/supabase/migrations/*.sql; do
  [ -e "$migration" ] || continue
  echo "pq-journal: running migrations/${migration##*/}"
  pq_psql -f "$migration"
done
