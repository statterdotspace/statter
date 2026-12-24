#!/usr/bin/env bash
# backup and restore: bundled and external database, confirmations, the safety copy.
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

no_tty() { EXTRA_ENV+=(STATTER_TTY="$SB/no-tty"); }

the_backup() { ls -1d "$STATTER_HOME"/backups/statter-* 2>/dev/null | head -n 1; }

PG_PW='p@ss:w/rd%x'
PG_PW_ENC='p%40ss%3Aw%2Frd%25x'

external_db() { # [query]
  statter_env_set_sb DATABASE_URL "postgres://app:${PG_PW_ENC}@db.example.com:6543/statter_prod${1:+?$1}"
}

statter_env_set_sb() {
  grep -v "^$1=" "$ENV_F" >"$ENV_F.new"; printf '%s=%s\n' "$1" "$2" >>"$ENV_F.new"; mv "$ENV_F.new" "$ENV_F"; chmod 600 "$ENV_F"
}

# Every external command logs its argv: a password there would show in `ps`.
argv_spy() {
  local c real
  mkdir -p "$SB/spy"
  for c in grep sed awk tr cut head tail mktemp chmod mv cp cat openssl wc date sort ls mkdir rm \
    dirname basename env sh shasum sha256sum printf; do
    real="$(PATH=/usr/bin:/bin command -v "$c")" || continue
    printf '#!/bin/sh\nprintf "%%s\\n" "%s $*" >>"%s"\nexec "%s" "$@"\n' "$c" "$SB/argv.log" "$real" >"$SB/spy/$c"
    chmod +x "$SB/spy/$c"
  done
  EXTRA_ENV+=(PATH="$SB/spy:$SB/stubs:/usr/bin:/bin")
}

assert_no_password_anywhere() {
  local s
  for s in "$PG_PW" "$PG_PW_ENC"; do
    if grep -qF -- "$s" "$SB/argv.log" "$STUB_DIR/log" 2>/dev/null; then
      fail "the database password was passed as an argument: $(grep -F -- "$s" "$SB/argv.log" "$STUB_DIR/log" | head -n 3)"
    fi
    assert_not_contains "$OUT$ERR" "$s" "the password was printed"
  done
}

# ---- backup -----------------------------------------------------------------------------------

t_backup_of_the_bundled_database() {
  no_tty
  st backup
  assert_rc 0
  local d
  d="$(the_backup)"
  assert_file_exists "$d/database.dump"
  assert_eq "PGDMP-stub-archive" "$(cat "$d/database.dump")"
  assert_file_mode 700 "$STATTER_HOME/backups"
  assert_file_mode 700 "$d"
  assert_file_mode 600 "$d/database.dump"
  assert_file_mode 600 "$d/database.dump.sha256"
  assert_file_mode 600 "$d/manifest.txt"
  (cd "$d" && openssl dgst -sha256 -r database.dump | cut -d' ' -f1 >"$SB/sha")
  assert_eq "$(cat "$SB/sha")  database.dump" "$(cat "$d/database.dump.sha256")"
  assert_log "exec -T database sh -c .*pg_dump -Fc.* statter-op-dump\$"
  assert_file_missing "$d/.env" ".env is only added when asked"
  assert_contains "$OUT" ".env            NOT included"
  assert_contains "$OUT" "Redis"
  assert_contains "$OUT" "S3 bucket"
  assert_contains "$OUT" "statter restore $d"
  assert_contains "$OUT" "sha256 $(cat "$SB/sha")"
  grep -q '^schema_migration=1797974176179 AddInstanceSettings$' "$d/manifest.txt" || fail "manifest: $(cat "$d/manifest.txt")"
  assert_not_contains "$(cat "$d/manifest.txt")" "$(env_value POSTGRES_PASSWORD)"
}

t_backup_include_env_copies_it_without_printing_it() {
  st backup --include-env
  assert_rc 0
  local d
  d="$(the_backup)"
  cmp -s "$ENV_F" "$d/.env" || fail ".env copy differs"
  assert_file_mode 600 "$d/.env"
  assert_not_contains "$OUT$ERR" "$(env_value JWT_SECRET)"
  assert_not_contains "$OUT$ERR" "$(env_value MONITOR_SECRETS_KEY)"
}

t_backup_asks_for_env_on_a_terminal_yes_by_default() {
  with_tty ""
  st backup
  assert_rc 0
  assert_file_exists "$(the_backup)/.env"
  rm -rf "$STATTER_HOME/backups"
  with_tty "n"
  st backup
  assert_file_missing "$(the_backup)/.env"
}

t_backup_output_and_keep() {
  mkdir -p "$STATTER_HOME/backups"
  mkdir "$STATTER_HOME/backups/statter-20200101-000000" "$STATTER_HOME/backups/statter-20200102-000000" "$STATTER_HOME/backups/statter-20200103-000000"
  : >"$STATTER_HOME/backups/pre-restore-20200101-000000.dump"
  : >"$STATTER_HOME/backups/notes.txt"
  no_tty
  st backup --keep 2
  assert_rc 0
  assert_file_missing "$STATTER_HOME/backups/statter-20200101-000000"
  assert_file_missing "$STATTER_HOME/backups/statter-20200102-000000"
  assert_file_exists "$STATTER_HOME/backups/statter-20200103-000000"
  assert_file_exists "$STATTER_HOME/backups/pre-restore-20200101-000000.dump" "--keep only rotates statter-* backups"
  assert_file_exists "$STATTER_HOME/backups/notes.txt"
  st backup --output "$SB/elsewhere"
  assert_rc 0
  assert_file_exists "$SB/elsewhere/database.dump"
  st backup --output "$SB/elsewhere"
  assert_rc 1
  assert_contains "$ERR" "not empty"
  st backup --keep 0
  assert_rc 2
}

t_backup_refuses_a_stopped_database() {
  stub_out inspect exited
  st backup
  assert_rc 1
  assert_contains "$ERR" "statter start database"
  assert_file_missing "$STATTER_HOME/backups/statter-"*
}

t_failed_dump_leaves_nothing() {
  stub_rc op-dump 1
  stub_err op-dump "pg_dump: error: connection failed"
  no_tty
  st backup
  assert_rc 1
  assert_contains "$ERR" "pg_dump: error: connection failed"
  [ -z "$(ls -A "$STATTER_HOME/backups" 2>/dev/null)" ] || fail "a failed backup left files: $(ls -A "$STATTER_HOME/backups")"
}

t_backup_dry_run_does_nothing() {
  st backup --dry-run --include-env --keep 3
  assert_rc 0
  assert_contains "$OUT" "[dry-run] pg_dump -Fc"
  assert_file_missing "$STATTER_HOME/backups"
  assert_no_log "statter-op-"
}

t_external_backup_keeps_the_password_out_of_argv() {
  external_db "sslmode=verify-full"
  printf 'ca\n' >"$SB/ca.pem"
  statter_env_set_sb STATTER_CA_FILE "$SB/ca.pem"
  argv_spy
  no_tty
  st backup
  assert_rc 0
  assert_no_password_anywhere
  assert_log "^ENV PGHOST=db.example.com\$"
  assert_log "^ENV PGPORT=6543\$"
  assert_log "^ENV PGUSER=app\$"
  assert_log "^ENV PGDATABASE=statter_prod\$"
  assert_log "^ENV PGPASSWORD=set\$"
  assert_log "^ENV PGSSLMODE=verify-full\$"
  assert_log "^ENV STATTER_PG_ROOTS=bundle\$"
  assert_log "-v $SB/ca.pem:/etc/statter/ca.pem:ro"
  assert_log "add-host host.docker.internal:host-gateway"
  assert_log "run --rm .* postgres:17-alpine sh -c .* statter-op-dump\$"
  assert_no_log "exec -T database"
  assert_contains "$OUT" "external, db.example.com:6543"
  assert_eq "PGDMP-stub-archive" "$(cat "$(the_backup)/database.dump")"
}

t_external_client_matches_the_server_major() {
  external_db
  stub_out op-version 160004
  no_tty
  st backup
  assert_rc 0
  assert_log "postgres:17-alpine sh -c .* statter-op-version"
  assert_log "postgres:16-alpine sh -c .* statter-op-dump"
}

t_external_sslmode_follows_node_postgres() {
  local q
  no_tty
  for q in "sslmode=require:verify-full" "sslmode=prefer:verify-full" "sslmode=no-verify:require" \
    "sslmode=disable:disable" ":prefer" "ssl=true:verify-full" "uselibpqcompat=true&sslmode=require:require"; do
    external_db "${q%:*}"
    : >"$STUB_DIR/log"
    st backup --dry-run
    assert_rc 0 "$q"
    assert_contains "$OUT" "sslmode ${q##*:}" "$q"
  done
  external_db "sslmode=verify-full"
  : >"$STUB_DIR/log"
  st backup
  assert_log "^ENV PGSSLROOTCERT=/etc/ssl/certs/ca-certificates.crt\$"
}

t_external_unsupported_tls_is_refused() {
  external_db "sslmode=verify-full&sslcert=/x/c.pem&sslkey=/x/k.pem"
  st backup
  assert_rc 1
  assert_contains "$ERR" "client certificate"
  external_db "sslmode=verify-full&sslrootcert=/somewhere/ca.pem"
  st backup
  assert_rc 1
  assert_contains "$ERR" "STATTER_CA_FILE"
  assert_no_log "statter-op-dump"
}

t_external_connection_failure_is_explained_without_the_password() {
  external_db
  stub_rc op-version 2
  stub_err op-version "psql: error: connection to server at \"db.example.com\", port 6543 failed: FATAL: password authentication failed for user \"app\" ($PG_PW)"
  argv_spy
  no_tty
  st backup
  assert_rc 1
  assert_contains "$ERR" "could not connect to the external database db.example.com:6543/statter_prod"
  assert_contains "$ERR" "password authentication failed"
  assert_contains "$ERR" "********"
  assert_no_password_anywhere
  [ -z "$(ls -A "$STATTER_HOME/backups" 2>/dev/null)" ] || fail "a failed backup left files"
}

# ---- restore ----------------------------------------------------------------------------------

make_backup() { # <dir>: a backup as statter backup writes it
  mkdir -p "$1"
  printf 'PGDMP-old\n' >"$1/database.dump"
  (cd "$1" && printf '%s  database.dump\n' "$(openssl dgst -sha256 -r database.dump | cut -d' ' -f1)" >database.dump.sha256)
  printf 'statter_version=1.0.0\ncreated=2026-01-01T00:00:00Z\n' >"$1/manifest.txt"
}

t_restore_without_a_terminal_needs_yes_and_force() {
  make_backup "$SB/bk"
  no_tty
  st restore "$SB/bk"
  assert_rc 1
  assert_contains "$ERR" "REPLACES the database statter"
  assert_contains "$ERR" "EVERYTHING WRITTEN SINCE THAT BACKUP IS LOST"
  assert_contains "$ERR" "pass --yes"
  st restore "$SB/bk" --yes
  assert_rc 1
  assert_contains "$ERR" "--force"
  assert_no_log " stop "
  assert_no_log "statter-op-restore"
  assert_no_log "statter-op-dump\$"
}

t_restore_saves_the_current_database_first() {
  make_backup "$SB/bk"
  st restore "$SB/bk" --yes --force
  assert_rc 0
  assert_contains "$OUT" "Checksum OK"
  local pre
  pre="$(ls -1 "$STATTER_HOME"/backups/pre-restore-*.dump)"
  assert_file_exists "$pre"
  assert_file_exists "$pre.sha256"
  assert_file_mode 600 "$pre"
  # The order: the safety copy, stop, restore in one transaction, start.
  grep -nE 'statter-op-dump$| stop api scheduler worker|statter-op-restore|up -d --no-build$' "$STUB_DIR/log" | cut -d: -f1 >"$SB/order"
  assert_eq 4 "$(grep -c . "$SB/order")" "steps: $(cat "$STUB_DIR/log" | grep -v '^STDIN')"
  sort -n "$SB/order" | cmp -s - "$SB/order" || fail "steps out of order: $(cat "$STUB_DIR/log")"
  assert_log "cp $SB/bk/database.dump database:/tmp/statter-restore-"
  assert_log "single-transaction"
  assert_log "DROP SCHEMA IF EXISTS public CASCADE"
  assert_log "pg_restore --no-owner --no-acl"
  assert_log "exec -T database rm -f /tmp/statter-restore-"
  assert_contains "$OUT" "statter restore $pre goes back"
  assert_contains "$OUT" "All services are up."
}

t_restore_on_a_terminal_wants_the_database_name() {
  make_backup "$SB/bk"
  with_tty "yes"
  st restore "$SB/bk"
  assert_rc 1
  assert_contains "$ERR" "nothing was changed"
  assert_no_log "statter-op-restore"
  with_tty "statter"
  st restore "$SB/bk"
  assert_rc 0
  assert_log "statter-op-restore"
}

t_restore_checks_the_file() {
  make_backup "$SB/bk"
  printf 'tampered\n' >>"$SB/bk/database.dump"
  st restore "$SB/bk" --yes --force
  assert_rc 1
  assert_contains "$ERR" "checksum"
  printf 'CREATE TABLE x();\n' >"$SB/plain.sql"
  st restore "$SB/plain.sql" --yes --force
  assert_rc 1
  assert_contains "$ERR" "not a pg_dump custom-format archive"
  st restore "$SB/missing" --yes
  assert_rc 1
  st restore
  assert_rc 2
  assert_no_log "statter-op-"
  # A damaged table of contents is found before anything stops.
  make_backup "$SB/bk2"
  stub_rc op-list 1
  stub_err op-list "pg_restore: error: could not read from input file: end of file"
  st restore "$SB/bk2" --yes --force
  assert_rc 1
  assert_contains "$ERR" "pg_restore cannot read"
  assert_no_log " stop api"
  assert_no_log "statter-op-restore"
}

t_restore_of_an_upgrade_dump_without_checksum() {
  printf 'PGDMP-upgrade\n' >"$STATTER_HOME/backup-20260101-000000.dump"
  st restore "$STATTER_HOME/backup-20260101-000000.dump" --yes --force
  assert_rc 0
  assert_contains "$ERR" "integrity cannot be checked"
  assert_log "statter-op-restore"
}

t_restore_into_an_empty_database_needs_no_force_and_no_copy() {
  make_backup "$SB/bk"
  stub_out op-tables 0
  st restore "$SB/bk" --yes
  assert_rc 0
  assert_contains "$OUT" "no safety copy is needed"
  assert_file_missing "$STATTER_HOME/backups"
}

t_restore_stops_when_the_safety_copy_fails() {
  make_backup "$SB/bk"
  stub_rc op-dump 1
  st restore "$SB/bk" --yes --force
  assert_rc 1
  assert_contains "$ERR" "nothing was changed"
  assert_no_log " stop api"
  assert_no_log "statter-op-restore"
}

t_failed_restore_rolls_back_and_starts_the_stack() {
  make_backup "$SB/bk"
  stub_rc op-restore 3
  stub_err op-restore 'ERROR:  syntax error at or near "statter_pg_restore_failed"'
  st restore "$SB/bk" --yes --force
  assert_rc 1
  assert_contains "$ERR" "rolled back"
  assert_contains "$ERR" "statter_pg_restore_failed"
  assert_log "up -d --no-build\$"
  assert_contains "$OUT" "safety copy of the database is"
}

t_restore_warns_about_a_newer_schema() {
  make_backup "$SB/bk"
  stub_out op-dump-migration "1897000000000 FromTheFuture"
  st restore "$SB/bk" --yes --force
  assert_rc 0
  assert_contains "$ERR" "NEWER schema (1897000000000 FromTheFuture)"
  assert_contains "$OUT" "Made by Statter 1.0.0"
}

t_restore_leaves_env_alone_and_says_so() {
  make_backup "$SB/bk"
  printf 'MONITOR_SECRETS_KEY=other\n' >"$SB/bk/.env"
  cp "$ENV_F" "$SB/env.before"
  st restore "$SB/bk" --yes --force
  assert_rc 0
  cmp -s "$SB/env.before" "$ENV_F" || fail "restore changed .env"
  assert_contains "$OUT" ".env was NOT changed"
  assert_contains "$OUT" "$SB/bk/.env"
}

t_restore_dry_run_does_nothing() {
  make_backup "$SB/bk"
  st restore "$SB/bk" --dry-run
  assert_rc 0
  assert_contains "$OUT" "[dry-run] replace the database statter"
  assert_no_log "statter-op-|stop|cp "
}

t_external_restore_mounts_the_dump_and_hides_the_password() {
  make_backup "$SB/bk"
  external_db "sslmode=verify-full"
  argv_spy
  st restore "$SB/bk" --yes --force
  assert_rc 0
  assert_no_password_anywhere
  assert_log "-v $SB/bk/database.dump:/backup/database.dump:ro .* statter-op-restore /backup/database.dump\$"
  assert_no_log "exec -T database"
  assert_no_log "compose .* cp "
  assert_contains "$ERR" "REPLACES the database statter_prod (external, db.example.com:6543"
}

run_tests
