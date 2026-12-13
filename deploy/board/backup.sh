#!/usr/bin/env bash
# Board-only nightly backup, run by the `backup` service in compose.yaml.
# Connection settings come from PGHOST, PGUSER, PGDATABASE and PGPASSWORD.
#
#   backup.sh                    loop: sleep until 03:00 local time (TZ), dump, prune, repeat
#   backup.sh once               dump now, then prune (run by hand: see docs/SETUP.md)
#   backup.sh seconds-until-3am  print the seconds until the next 03:00
#
# Dumps go to PQ_BACKUP_DIR (default /backups) as pq-journal-YYYY-MM-DD.dump.
# pg_dump writes a temp file that is renamed only on success, and pruning
# (keep the newest PQ_BACKUP_KEEP, default 30) runs only after a good dump,
# so a failed night never replaces or deletes a good dump. Needs GNU date.
set -u
umask 077

backup_dir=${PQ_BACKUP_DIR:-/backups}
keep=${PQ_BACKUP_KEEP:-30}

log() {
  echo "pq-journal backup: $*"
}

seconds_until_3am() {
  local now today next
  now=$(date +%s) || return 1
  today=$(date -d "@$now" +%F) || return 1
  next=$(date -d "$today 03:00" +%s) || return 1
  if [ "$next" -le "$now" ]; then
    next=$(date -d "$today 03:00 next day" +%s) || return 1
  fi
  echo $((next - now))
}

prune() {
  local dumps=("$backup_dir"/pq-journal-[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9].dump)
  [ -e "${dumps[0]}" ] || return 0
  # The glob sorts by name, which is by date: the oldest come first.
  local excess=$((${#dumps[@]} - keep)) i
  for ((i = 0; i < excess; i++)); do
    rm -f -- "${dumps[i]}" && log "pruned ${dumps[i]##*/}"
  done
}

dump_once() {
  local day file tmp
  day=$(date +%F) || return 1
  file="$backup_dir/pq-journal-$day.dump"
  tmp="$backup_dir/.pq-journal-$day.dump.partial"
  if pg_dump -Fc -f "$tmp"; then
    mv -f -- "$tmp" "$file" || return 1
    log "wrote ${file##*/}"
    prune
  else
    rm -f -- "$tmp"
    log "pg_dump failed; existing dumps kept" >&2
    return 1
  fi
}

loop() {
  local seconds
  while true; do
    if ! seconds=$(seconds_until_3am) || ! [ "$seconds" -gt 0 ] 2>/dev/null; then
      log "could not work out the time until 03:00; retrying in an hour" >&2
      sleep 3600
      continue
    fi
    log "next dump in ${seconds}s"
    sleep "$seconds"
    dump_once || true
    # Clear of 03:00 before working out the next wait, so a sleep that wakes
    # a moment early can't dump twice the same night.
    sleep 60
  done
}

case "${1:-loop}" in
  loop) loop ;;
  once) dump_once ;;
  seconds-until-3am) seconds_until_3am ;;
  *)
    echo "usage: $0 [loop|once|seconds-until-3am]" >&2
    exit 2
    ;;
esac
