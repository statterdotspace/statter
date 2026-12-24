#!/usr/bin/env bash
# Source it, do not run it. backup and restore of the database (and a copy of .env).
# Written for bash 3.2+ (macOS) and does not rely on the caller's `set -e`.
#
# A backup is a directory backups/statter-<date>/ with database.dump (pg_dump -Fc, the format of
# the upgrade's backup-<date>.dump too), database.dump.sha256, manifest.txt and, when asked for,
# .env. The bundled database is dumped inside its own container; an external one (DATABASE_URL)
# from a throwaway postgres container of the server's major version. Its password only travels in
# the environment of that container (PGPASSWORD), never in an argument.

BK_EXTERNAL=false
BK_DB=""
BK_WHERE=""
BK_IMAGE=""
BK_HOST=""
BK_PORT=""
BK_USER=""
BK_PASS=""
BK_SSLMODE=""
BK_ROOTCERT=""
BK_ROOTS=""
BK_CA=""
BK_FILE=""
BK_SUMMARY_SIZE=""
BK_SUMMARY_SHA=""
BK_TMP_IN_DB=""
BK_IN_PATH=""

help_backup() {
  cat <<'EOF'
Usage: statter backup [--include-env] [--output <dir>] [--keep N] [--dry-run] [--dir <path>]

Writes backups/statter-<date>/ in the installation (or --output <dir>; mode 700, files 600):
  database.dump          pg_dump -Fc of the database, bundled or external (DATABASE_URL)
  database.dump.sha256   its checksum (sha256sum -c works)
  manifest.txt           version, database, schema; no secrets
  .env                   with --include-env (asked on a terminal, Yes by default)

.env holds MONITOR_SECRETS_KEY, INTEGRATION_SECRETS_KEYS and JWT_SECRET: without them stored
monitor passwords, integration tokens and the mail / sign-in secrets of the dump stay sealed.
Keep it with the dump, somewhere safe. Not in a backup: Redis (rate limits, one-time codes and
caches only) and the files in your S3 bucket (back that up with your provider).

Options:
  --include-env   add a copy of .env without asking
  --output <dir>  write the backup there instead (a new or empty directory)
  --keep N        then delete all but the newest N statter-* backups in backups/
  --dry-run       only say what would happen

External database: the client is a postgres:<server major>-alpine container that reaches the
server like the api does (host.docker.internal included); TLS follows sslmode of DATABASE_URL as
the api reads it, a private CA comes from STATTER_CA_FILE.

Example (cron, daily at 03:30):
  30 3 * * * /usr/local/bin/statter backup --keep 7 >>/var/log/statter-backup.log 2>&1
EOF
}

help_restore() {
  cat <<'EOF'
Usage: statter restore <backup dir|file.dump> [--yes] [--force] [--dry-run] [--dir <path>]

REPLACES the current database with the backup; everything written since is lost. Takes a directory
of 'statter backup' or a .dump of 'statter upgrade' (backup-<date>.dump).

  1. checks the file (pg_dump custom format, the .sha256 next to it when there is one)
  2. asks you to type the database name (on a terminal); without one --yes is needed, and
     --force as well when the database is not empty
  3. dumps the current database to backups/pre-restore-<date>.dump; stops when that fails
  4. stops api, scheduler and worker, restores in one transaction (a failure changes nothing),
     starts the stack and waits until it is healthy; the api runs pending migrations at start

.env is never touched. A backup made with a NEWER Statter has a schema this version does not know:
upgrade first (statter upgrade --version <x.y.z>), then restore.
EOF
}

# ---- helpers ----------------------------------------------------------------------------------

bk_size() { # <file>: bytes, human readable
  wc -c <"$1" | awk '{ b = $1
    if (b >= 1048576) printf "%.1f MB", b / 1048576
    else if (b >= 1024) printf "%.1f KB", b / 1024
    else printf "%d B", b }'
}

bk_stamp() { date +%Y%m%d-%H%M%S; }

bk_root() { printf '%s/backups' "$HOME_DIR"; }

bk_new_path() { # <dir> <prefix> <suffix>: a name that does not exist yet
  local f n=1 stamp
  stamp="$(bk_stamp)"
  f="$1/$2$stamp$3"
  while [ -e "$f" ]; do
    n=$((n + 1))
    f="$(printf '%s/%s%s-%02d%s' "$1" "$2" "$stamp" "$n" "$3")"
  done
  printf '%s' "$f"
}

bk_mkroot() {
  local r
  r="$(bk_root)"
  mkdir -p "$r" || die "could not create $r"
  chmod 700 "$r"
}

bk_query_param() { # <query> <name>
  printf '%s' "$1" | tr '&' '\n' | sed -n "s/^$2=//p" | head -n 1
}

# The connection of DATABASE_URL, split into the PG* variables libpq reads. TLS as node-postgres
# (what the api uses) reads sslmode: prefer, require and verify-ca verify the certificate like
# verify-full, no-verify encrypts without checking; uselibpqcompat=true keeps the libpq meaning.
bk_parse_url() { # <url>
  local url="$1" rest query="" auth hostport userinfo mode compat ssl root
  case "$url" in
    postgres://* | postgresql://*) rest="${url#*://}" ;;
    *) die "DATABASE_URL is not a postgres:// URL" ;;
  esac
  case "$rest" in *\?*) query="${rest#*\?}"; rest="${rest%%\?*}" ;; esac
  auth="${rest%%/*}"
  BK_DB=""
  [ "$auth" = "$rest" ] || BK_DB="$(statter_url_decode "${rest#*/}")"
  BK_USER=""; BK_PASS=""
  case "$auth" in
    *@*)
      userinfo="${auth%@*}"
      hostport="${auth##*@}"
      case "$userinfo" in
        *:*) BK_USER="$(statter_url_decode "${userinfo%%:*}")"; BK_PASS="$(statter_url_decode "${userinfo#*:}")" ;;
        *) BK_USER="$(statter_url_decode "$userinfo")" ;;
      esac
      ;;
    *) hostport="$auth" ;;
  esac
  case "$hostport" in
    \[*\]:*) BK_HOST="${hostport%%]:*}"; BK_HOST="${BK_HOST#[}"; BK_PORT="${hostport##*]:}" ;;
    \[*\]) BK_HOST="${hostport#[}"; BK_HOST="${BK_HOST%]}"; BK_PORT="" ;;
    *:*) BK_HOST="${hostport%:*}"; BK_PORT="${hostport##*:}" ;;
    *) BK_HOST="$hostport"; BK_PORT="" ;;
  esac
  BK_PORT="${BK_PORT:-5432}"
  [ -n "$BK_HOST" ] || die "DATABASE_URL has no host"
  [ -n "$BK_DB" ] || die "DATABASE_URL has no database name (postgres://…/<database>)"
  case "$BK_PASS$BK_USER$BK_DB" in *$'\n'* | *$'\r'*) die "DATABASE_URL contains a line break" ;; esac

  if [ -n "$(bk_query_param "$query" sslcert)$(bk_query_param "$query" sslkey)" ]; then
    die "DATABASE_URL uses a client certificate (sslcert/sslkey): statter backup cannot use it. Dump the database with your own pg_dump."
  fi
  mode="$(bk_query_param "$query" sslmode)"
  compat="$(bk_query_param "$query" uselibpqcompat)"
  ssl="$(bk_query_param "$query" ssl)"
  root="$(bk_query_param "$query" sslrootcert)"
  BK_ROOTCERT=""; BK_ROOTS=""
  if [ -n "$root" ] && [ "$root" != /etc/statter/ca.pem ]; then
    die "DATABASE_URL sets sslrootcert=$root, a file inside the api container. statter backup only knows the CA of STATTER_CA_FILE (sslrootcert=/etc/statter/ca.pem or none)."
  fi
  if [ "$compat" = true ]; then
    case "$mode" in "" | disable | allow | prefer | require | verify-ca | verify-full) BK_SSLMODE="${mode:-prefer}" ;; *) die "DATABASE_URL: unknown sslmode=$mode" ;; esac
  else
    case "$mode" in
      disable) BK_SSLMODE=disable ;;
      no-verify) BK_SSLMODE=require ;;
      prefer | require | verify-ca | verify-full) BK_SSLMODE=verify-full ;;
      "")
        BK_SSLMODE=prefer
        case "$ssl" in true | 1) BK_SSLMODE=verify-full ;; esac
        [ -z "$root" ] || BK_SSLMODE=verify-full
        ;;
      *) die "DATABASE_URL: unknown sslmode=$mode" ;;
    esac
  fi
  BK_CA="$(env_get STATTER_CA_FILE)"
  if [ -n "$root" ] && [ -z "$BK_CA" ]; then die "DATABASE_URL sets sslrootcert=/etc/statter/ca.pem but STATTER_CA_FILE is empty"; fi
  if [ -n "$BK_CA" ] && [ ! -r "$BK_CA" ]; then die "STATTER_CA_FILE=$BK_CA is not readable here"; fi
  case "$BK_SSLMODE" in
    verify-ca | verify-full)
      # node trusts the system CAs plus NODE_EXTRA_CA_CERTS; an explicit sslrootcert replaces them.
      if [ -n "$root" ]; then BK_ROOTCERT=/etc/statter/ca.pem
      elif [ -n "$BK_CA" ]; then BK_ROOTS=bundle
      else BK_ROOTCERT=/etc/ssl/certs/ca-certificates.crt
      fi
      ;;
    require) [ -z "$root" ] || BK_ROOTCERT=/etc/statter/ca.pem ;;
  esac
}

# Decides bundled or external and fills BK_*.
bk_target() {
  local url
  url="$(env_get DATABASE_URL)"
  if [ -n "$url" ]; then
    BK_EXTERNAL=true
    bk_parse_url "$url"
    BK_WHERE="external, $BK_HOST:$BK_PORT, sslmode $BK_SSLMODE"
    BK_IMAGE="$(sed -n 's/^[[:space:]]*image:[[:space:]]*\(postgres:[^[:space:]]*\).*/\1/p' "$COMPOSE_FILE" | head -n 1)"
    BK_IMAGE="${BK_IMAGE:-postgres:17-alpine}"
  else
    BK_EXTERNAL=false
    BK_DB="$(env_get POSTGRES_DB)"
    BK_DB="${BK_DB:-statter}"
    BK_WHERE="bundled"
  fi
}

# Every database command goes through here: sh -c <script> in the database container, or in a
# client container with the connection in PG* variables. $0 of the script names the step.
BK_PG_PREFIX='set -e; if [ -n "${POSTGRES_USER:-}" ]; then export PGUSER="$POSTGRES_USER" PGDATABASE="$POSTGRES_DB"; fi; if [ "${STATTER_PG_ROOTS:-}" = bundle ]; then cat /etc/ssl/certs/ca-certificates.crt /etc/statter/ca.pem >/tmp/roots.pem; export PGSSLROOTCERT=/tmp/roots.pem; fi; '

bk_pg() { # <step> <script> [args…]; [--mount <host file> <container path>] before <step>
  local mount_src="" mount_dst="" step script
  if [ "$1" = --mount ]; then mount_src="$2"; mount_dst="$3"; shift 3; fi
  step="$1"; script="$2"; shift 2
  if [ "$BK_EXTERNAL" != true ]; then
    dc exec -T database sh -c "$BK_PG_PREFIX$script" "statter-op-$step" "$@" </dev/null
    return
  fi
  (
    export PGHOST="$BK_HOST" PGPORT="$BK_PORT" PGUSER="$BK_USER" PGDATABASE="$BK_DB" PGSSLMODE="$BK_SSLMODE"
    export PGCONNECT_TIMEOUT=10 PGAPPNAME=statter-backup
    [ -z "$BK_PASS" ] || export PGPASSWORD="$BK_PASS"
    [ -z "$BK_ROOTCERT" ] || export PGSSLROOTCERT="$BK_ROOTCERT"
    [ -z "$BK_ROOTS" ] || export STATTER_PG_ROOTS="$BK_ROOTS"
    set -- docker run --rm --add-host host.docker.internal:host-gateway \
      -e PGHOST -e PGPORT -e PGUSER -e PGDATABASE -e PGSSLMODE -e PGCONNECT_TIMEOUT -e PGAPPNAME \
      ${BK_PASS:+-e PGPASSWORD} ${BK_ROOTCERT:+-e PGSSLROOTCERT} ${BK_ROOTS:+-e STATTER_PG_ROOTS} \
      ${BK_CA:+-v "$BK_CA:/etc/statter/ca.pem:ro"} \
      ${mount_src:+-v "$mount_src:$mount_dst:ro"} \
      "$BK_IMAGE" sh -c "$BK_PG_PREFIX$script" "statter-op-$step" "$@"
    "$@" </dev/null
  )
}

# Errors of a client: libpq does not print passwords, this makes sure.
bk_redact() {
  local text="$1"
  if [ -n "$BK_PASS" ]; then text="${text//"$BK_PASS"/********}"; fi
  printf '%s' "$text"
}

bk_sql() { # <step> <sql>: one value
  bk_pg "$1" 'psql -XAtq -v ON_ERROR_STOP=1 -c "$1"' "$2"
}

# For an external server: a client of its major version (pg_dump refuses newer servers, and an
# older pg_restore cannot read a newer archive). Fails with libpq's own reason.
bk_pick_client() {
  local out rc=0 num major
  [ "$BK_EXTERNAL" = true ] || return 0
  out="$(bk_sql version 'show server_version_num' 2>&1)" || rc=$?
  if [ "$rc" -ne 0 ]; then
    printf 'ERROR: could not connect to the external database %s:%s/%s from a container:\n' "$BK_HOST" "$BK_PORT" "$BK_DB" >&2
    bk_redact "$out" | tail -n 5 | sed 's/^/  /' >&2
    printf '\n' >&2
    case "$BK_HOST" in
      localhost | 127.* | ::1) printf 'Inside a container localhost is the container itself: a server on this machine is host.docker.internal.\n' >&2 ;;
    esac
    printf 'Check the address, the firewall and sslmode / STATTER_CA_FILE (the api log shows how it connects).\n' >&2
    exit 1
  fi
  num="$(printf '%s' "$out" | tr -dc '0-9')"
  [ -n "$num" ] && [ "$num" -ge 100000 ] || die "unexpected server version from the external database: $(bk_redact "$out" | head -c 80)"
  major=$((num / 10000))
  BK_IMAGE="postgres:$major-alpine"
}

# pg_dump -Fc of the target into <file> (mode 600) and <file>.sha256. 1 on failure, nothing left.
bk_dump() { # <file>
  local f="$1" part="$1.partial" err rc=0 magic sha
  err="$( { ( umask 077; bk_pg dump 'exec pg_dump -Fc' >"$part" ); } 2>&1 )" || rc=$?
  magic="$(head -c 5 "$part" 2>/dev/null || true)"
  if [ "$rc" -ne 0 ] || [ "$magic" != PGDMP ]; then
    rm -f "$part"
    printf 'ERROR: pg_dump failed%s\n' "$( [ -n "$err" ] && printf ':\n%s' "$(bk_redact "$err" | tail -n 5 | sed 's/^/  /')")" >&2
    return 1
  fi
  mv -f "$part" "$f" && chmod 600 "$f" || return 1
  sha="$(statter_sha256 "$f")"
  ( umask 077; printf '%s  %s\n' "$sha" "$(basename "$f")" >"$f.sha256" )
  BK_SUMMARY_SHA="$sha"
  BK_SUMMARY_SIZE="$(bk_size "$f")"
  return 0
}

# "<timestamp> <name>" of the newest migration the database has applied; empty when none.
bk_current_migration() {
  bk_sql migration 'select "timestamp" || $$ $$ || name from migrations order by "timestamp" desc limit 1' 2>/dev/null | head -n 1 || true
}

# Fails rather than guess: an unknown count must not skip the safety copy.
bk_user_tables() {
  local out
  out="$(bk_sql tables "select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname not in ('pg_catalog', 'information_schema') and n.nspname not like 'pg_toast%' and c.relkind in ('r', 'p')" 2>&1)" \
    || die "could not read the current database: $(bk_redact "$out" | tail -n 2)"
  out="$(printf '%s' "$out" | tr -dc '0-9')"
  [ -n "$out" ] || die "could not count the tables of the current database"
  printf '%s' "$out"
}

bk_prune() { # <keep>
  local root all="" n d
  root="$(bk_root)"
  for d in "$root"/statter-*; do
    d="$(basename "$d")"
    printf '%s' "$d" | grep -Eq '^statter-[0-9]{8}-[0-9]{6}(-[0-9]+)?$' && all="$all$d"$'\n'
  done
  all="$(printf '%s' "$all" | sort)"
  [ -n "$all" ] || return 0
  n="$(printf '%s\n' "$all" | grep -c .)"
  [ "$n" -gt "$1" ] || return 0
  printf '%s\n' "$all" | head -n $((n - $1)) | while IFS= read -r d; do
    rm -rf "${root:?}/$d" && say "Deleted the old backup $root/$d (--keep $1)"
  done
}

bk_ask_yes() { # <question>: Yes by default
  tty_open || return 2
  ask "$1 [Y/n]"
  case "$REPLY_VALUE" in n | N | no | NO) return 1 ;; esac
  return 0
}

# ---- backup -----------------------------------------------------------------------------------

cmd_backup() {
  local out="" keep="" include_env="" dir version mig created rc=0
  CLI_CONTEXT="statter backup"
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
    case "$1" in
      --include-env) include_env=true ;;
      --output | -o) cli_need_value "$1" $#; out="$2"; shift ;;
      --keep) cli_need_value "$1" $#; keep="$2"; shift ;;
      -*) usage_error "unknown option: $1" ;;
      *) usage_error "unexpected argument: $1" ;;
    esac
    shift
  done
  if [ "$WANT_HELP" = true ]; then help_backup; exit 0; fi
  if [ -n "$keep" ] && ! printf '%s' "$keep" | grep -Eq '^[1-9][0-9]*$'; then usage_error "--keep takes a number of backups, 1 or more"; fi
  cli_require_home
  bk_target
  if [ -n "$out" ]; then
    case "$out" in /*) ;; *) out="$(pwd)/$out" ;; esac
    if [ -e "$out" ] && [ -n "$(ls -A "$out" 2>/dev/null)" ]; then die "$out exists and is not empty"; fi
    dir="$out"
  else
    dir="$(bk_new_path "$(bk_root)" statter- "")"
  fi
  if [ "$DRY_RUN" = true ]; then
    plan "pg_dump -Fc of the database $BK_DB ($BK_WHERE) into $dir/database.dump (+ .sha256, manifest.txt; mode 600)"
    if [ "$include_env" = true ]; then plan "copy .env into $dir/.env"; else plan ".env: asked on a terminal (--include-env adds it)"; fi
    [ -z "$keep" ] || plan "keep the newest $keep statter-* backups in $(bk_root), delete the rest"
    return 0
  fi
  cli_need_docker
  if [ "$BK_EXTERNAL" != true ] && ! cli_service_ready database; then
    die "the database container is not running, so it cannot be dumped. Start it with: statter start database"
  fi
  bk_pick_client
  if [ -z "$include_env" ]; then
    bk_ask_yes "Add a copy of .env (the encryption keys; without it a restore is incomplete)?" || rc=$?
    case "$rc" in 0) include_env=true ;; *) include_env=false ;; esac
  fi

  [ -n "$out" ] || bk_mkroot
  created=false
  [ -e "$dir" ] || created=true
  ( umask 077; mkdir -p "$dir" ) || die "could not create $dir"
  chmod 700 "$dir"
  say "Dumping the database $BK_DB ($BK_WHERE) ..."
  if ! bk_dump "$dir/database.dump"; then
    if [ "$created" = true ]; then rm -rf "$dir"; else rm -f "$dir/database.dump.sha256"; fi
    die "no backup was made"
  fi
  if [ "$include_env" = true ]; then
    ( umask 077; cp "$ENV_FILE" "$dir/.env" ) && chmod 600 "$dir/.env" || die "could not copy .env into $dir"
  fi
  version="$(env_get STATTER_VERSION)"
  mig="$(bk_current_migration)"
  {
    printf 'created=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    printf 'statter_version=%s\n' "${version:-local}"
    printf 'database=%s\n' "$BK_WHERE"
    printf 'schema_migration=%s\n' "${mig:-unknown}"
    printf 'database.dump.sha256=%s\n' "$BK_SUMMARY_SHA"
    printf 'env_included=%s\n' "$include_env"
  } >"$dir/manifest.txt"
  chmod 600 "$dir/manifest.txt"

  say ""
  say "Backup written: $dir"
  say "  database.dump   $BK_SUMMARY_SIZE, sha256 $BK_SUMMARY_SHA"
  if [ "$include_env" = true ]; then
    say "  .env            the encryption keys (MONITOR_SECRETS_KEY, INTEGRATION_SECRETS_KEYS, JWT_SECRET): guard it like a password"
  else
    say "  .env            NOT included. Keep a copy of $ENV_FILE with this backup yourself (or use --include-env):"
    say "                  without MONITOR_SECRETS_KEY and INTEGRATION_SECRETS_KEYS the stored secrets cannot be read."
  fi
  say "Not included: Redis (only rate limits, one-time codes and caches) and the S3 bucket for uploads, if any."
  say "Restore with:  statter restore $dir"
  [ -z "$keep" ] || bk_prune "$keep"
  return 0
}

# ---- restore ----------------------------------------------------------------------------------

bk_cleanup_restore() {
  if [ -n "$BK_TMP_IN_DB" ]; then
    dc exec -T database rm -f "$BK_TMP_IN_DB" >/dev/null 2>&1 || true
    BK_TMP_IN_DB=""
  fi
}

# The newest migration in a dump: "<timestamp> <name>", empty when it has none.
bk_dump_migration() { # <path as the database command sees it>
  bk_pg ${BK_FILE:+--mount "$BK_FILE" /backup/database.dump} dump-migration \
    'pg_restore --data-only --table=migrations -f - "$1" 2>/dev/null | awk '"'"'/^COPY .*migrations/ { on = 1; next } /^\\\./ { on = 0 } on { print $2 " " $3 }'"'"' | sort -n | tail -n 1' "$1" 2>/dev/null || true
}

bk_confirm_restore() { # <tables now> <source>
  local tables="$1"
  printf '\n' >&2
  printf 'This REPLACES the database %s (%s) with %s.\n' "$BK_DB" "$BK_WHERE" "$2" >&2
  if [ "${tables:-0}" -gt 0 ]; then
    printf 'It has %s tables now: EVERYTHING WRITTEN SINCE THAT BACKUP IS LOST (a safety copy is made first).\n' "$tables" >&2
  else
    printf 'It has no tables now.\n' >&2
  fi
  if tty_open; then
    ask "Type the database name ($BK_DB) to replace it, anything else stops:"
    [ "$REPLY_VALUE" = "$BK_DB" ] || die "stopped: nothing was changed"
    return 0
  fi
  [ "$ASSUME_YES" = true ] || die "stopped: nothing was changed. Without a terminal pass --yes (and --force when the database is not empty)"
  if [ "${tables:-0}" -gt 0 ] && [ "$FORCE" != true ]; then
    die "stopped: the database is not empty ($tables tables). Pass --force as well to overwrite it"
  fi
}

cmd_restore() {
  local src="" file dumpdir tables pre="" rc=0 out
  CLI_CONTEXT="statter restore"
  FORCE=false
  POS=()
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
    case "$1" in
      --force) FORCE=true ;;
      -*) usage_error "unknown option: $1" ;;
      *) POS+=("$1") ;;
    esac
    shift
  done
  if [ "$WANT_HELP" = true ]; then help_restore; exit 0; fi
  [ ${#POS[@]} -eq 1 ] || usage_error "restore needs one backup (a directory of statter backup or a .dump file)"
  src="${POS[0]}"
  cli_require_home
  if [ -d "$src" ]; then file="$src/database.dump"; else file="$src"; fi
  [ -f "$file" ] && [ -r "$file" ] || die "no readable dump at $file"
  case "$file" in /*) ;; *) file="$(cd "$(dirname "$file")" && pwd -P)/$(basename "$file")" ;; esac
  dumpdir="$(dirname "$file")"
  bk_restore_check_file "$file"
  bk_target
  if [ "$DRY_RUN" = true ]; then
    plan "replace the database $BK_DB ($BK_WHERE) with $file (asks first; --yes, plus --force for a database with tables)"
    plan "dump the current database to $(bk_root)/pre-restore-<date>.dump first"
    plan "stop api scheduler worker; DROP SCHEMA public CASCADE and pg_restore --no-owner --no-acl in one transaction"
    plan "$(cli_dc_hint) up -d --no-build; wait until healthy (the api runs pending migrations)"
    return 0
  fi
  cli_need_docker
  trap bk_cleanup_restore EXIT
  bk_restore_stage "$file"
  out="$(bk_pg ${BK_FILE:+--mount "$BK_FILE" /backup/database.dump} list 'pg_restore -l "$1" >/dev/null' "$BK_IN_PATH" 2>&1)" \
    || die "pg_restore cannot read $file: $(printf '%s' "$out" | tail -n 2)"
  tables="$(bk_user_tables)" || exit 1
  bk_restore_compare_schema "$dumpdir"
  bk_confirm_restore "$tables" "$file"

  if [ "${tables:-0}" -gt 0 ]; then
    bk_mkroot
    pre="$(bk_new_path "$(bk_root)" pre-restore- .dump)"
    say "Saving the current database to $pre ..."
    bk_dump "$pre" || die "the safety copy of the current database failed, so nothing was changed"
  else
    say "The database is empty: no safety copy is needed."
  fi

  say "Stopping api, scheduler and worker ..."
  dc stop api scheduler worker >/dev/null 2>&1 || warn "could not stop every application service"
  say "Restoring $file ..."
  # One transaction: the schema is dropped and recreated with the data of the dump, or (on any
  # error, a truncated dump included) nothing changes. DROP SCHEMA instead of --clean also removes
  # tables a newer schema has and the dump does not. --no-owner/--no-acl: the roles of the source
  # server need not exist here; everything belongs to the user the api connects as.
  out="$(bk_pg ${BK_FILE:+--mount "$BK_FILE" /backup/database.dump} restore \
    '{ printf "%s\n" "SET client_min_messages = warning;" "DROP SCHEMA IF EXISTS public CASCADE;" "CREATE SCHEMA public;"; pg_restore --no-owner --no-acl -f - "$1" || echo "statter_pg_restore_failed;"; } | psql -X -q -v ON_ERROR_STOP=1 --single-transaction >/dev/null' "$BK_IN_PATH" 2>&1)" || rc=$?
  bk_cleanup_restore
  if [ "$rc" -ne 0 ]; then
    printf 'ERROR: the restore failed; the transaction was rolled back, the database is as before:\n' >&2
    bk_redact "$out" | grep -v '^NOTICE\|^DETAIL\|^drop cascades' | tail -n 8 | sed 's/^/  /' >&2
    say "Starting the stack again ..."
    dc up -d --no-build >/dev/null 2>&1 || true
    [ -z "$pre" ] || say "The safety copy of the database is $pre"
    exit 1
  fi
  say "Restored. Starting the stack (the api applies pending migrations) ..."
  dc up -d --no-build || die "'up -d' failed; the database is restored. See: statter logs api --tail 100"
  ops_load_services
  ops_wait "${OPS_SERVICES[*]}" || warn "look at the api log: statter logs api --tail 100"
  bk_restore_summary "$file" "$pre" "$dumpdir"
}

bk_restore_check_file() { # <file>: dies unless it is a pg_dump archive matching its .sha256
  local sha_file="$1.sha256" want got
  [ "$(head -c 5 "$1")" = PGDMP ] || die "$1 is not a pg_dump custom-format archive (pg_dump -Fc); a plain .sql dump is restored with psql by hand"
  if [ -f "$sha_file" ]; then
    want="$(cut -d' ' -f1 <"$sha_file" | head -n 1)"
    got="$(statter_sha256 "$1")"
    [ "$want" = "$got" ] || die "the checksum of $1 does not match $sha_file: the file is damaged or was changed"
    say "Checksum OK ($got)."
  else
    warn "no $(basename "$sha_file") next to the dump: its integrity cannot be checked"
  fi
}

# bk_restore_stage <file>: makes the dump readable where pg_restore runs; its path there in BK_IN_PATH.
bk_restore_stage() {
  local out
  if [ "$BK_EXTERNAL" = true ]; then
    bk_pick_client
    BK_FILE="$1"
    BK_IN_PATH=/backup/database.dump
    return 0
  fi
  if ! cli_service_ready database; then
    say "Starting the database container ..."
    dc up -d --no-build database || die "could not start the database container"
    cli_wait_healthy database || die "the database container did not become healthy; see: statter logs database"
  fi
  BK_IN_PATH="/tmp/statter-restore-$$.dump"
  out="$(dc cp "$1" "database:$BK_IN_PATH" 2>&1)" || die "could not copy the dump into the database container: $out"
  BK_TMP_IN_DB="$BK_IN_PATH"
}

bk_restore_compare_schema() { # <backup dir>: the migration of the dump against this installation's
  local cur dumpmig cur_ts dump_ts
  cur="$(bk_current_migration)"
  dumpmig="$(bk_dump_migration "$BK_IN_PATH")"
  cur_ts="${cur%% *}"; dump_ts="${dumpmig%% *}"
  [ -z "$dumpmig" ] || say "Schema of the backup: migration $dumpmig"
  if [ -f "$1/manifest.txt" ]; then say "Made by Statter $(sed -n 's/^statter_version=//p' "$1/manifest.txt") on $(sed -n 's/^created=//p' "$1/manifest.txt")."; fi
  if [ -n "$cur_ts" ] && [ -n "$dump_ts" ] && [ "$dump_ts" -gt "$cur_ts" ] 2>/dev/null; then
    warn "the backup has a NEWER schema ($dumpmig) than this installation ($cur). This version of Statter does not know it and may fail: upgrade to the version that made the backup first (statter upgrade --version <x.y.z>)."
  elif [ -z "$dump_ts" ]; then
    warn "the backup has no migrations table: it may not be a Statter database"
  fi
}

bk_restore_summary() { # <file> <safety copy or ""> <backup dir>
  say ""
  say "The database was replaced with $1."
  [ -z "$2" ] || say "The previous database is in $2 (statter restore $2 goes back)."
  if [ -f "$3/.env" ]; then
    say ".env was NOT changed. The backup has its own .env: if this is a new machine or the keys differ, copy"
    say "  MONITOR_SECRETS_KEY and INTEGRATION_SECRETS_KEYS (or the whole file) from $3/.env into $ENV_FILE,"
    say "  then: statter restart"
  else
    say ".env was not changed: it must hold the MONITOR_SECRETS_KEY and INTEGRATION_SECRETS_KEYS the backup was made with."
  fi
  return 0
}
