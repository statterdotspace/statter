#!/usr/bin/env bash
# Source it, do not run it.
# Written for bash 3.2+ (macOS) and does not rely on the caller's `set -e`.

CLI_KEEP_BACKUPS=10
CLI_BACKUP=""
FORCE=false
ALLOW_UNKNOWN=false

CFG_KEYS=()
CFG_VALS=()
CFG_ACTS=()
CFG_OLDS=()

# What the template mentions (also as `# KEY=`) plus every ${VAR} of the compose file. A key
# outside this set is almost always a typo that would be silently ignored.
cli_known_keys() {
  {
    if [ -f "$TEMPLATE" ]; then grep -Eo '^#? *[A-Z][A-Z0-9_]*=' "$TEMPLATE" | tr -d '# =' || true; fi
    if [ -f "$COMPOSE_FILE" ]; then grep -Eo '\$\{[A-Z][A-Z0-9_]*' "$COMPOSE_FILE" | tr -d '${' || true; fi
  } | sort -u
}

cli_suggest_key() {
  cli_known_keys | awk -v k="$1" '
    function lev(a, b,    i, j, la, lb, d, c) {
      la = length(a); lb = length(b)
      for (i = 0; i <= la; i++) d[i, 0] = i
      for (j = 0; j <= lb; j++) d[0, j] = j
      for (i = 1; i <= la; i++)
        for (j = 1; j <= lb; j++) {
          c = (substr(a, i, 1) == substr(b, j, 1)) ? 0 : 1
          d[i, j] = d[i - 1, j] + 1
          if (d[i, j - 1] + 1 < d[i, j]) d[i, j] = d[i, j - 1] + 1
          if (d[i - 1, j - 1] + c < d[i, j]) d[i, j] = d[i - 1, j - 1] + c
        }
      return d[la, lb]
    }
    { s = lev(k, $0); if (index($0, k) == 1 || index(k, $0) == 1) s = 1
      if (best == "" || s < bs) { best = $0; bs = s } }
    END { if (best != "" && bs <= 3) print best }'
}

cli_is_known() { cli_known_keys | grep -Fxq "$1"; }

cli_prune_backups() {
  local dir all n f
  dir="$(dirname "$ENV_FILE")"
  all="$(ls -1A "$dir" 2>/dev/null | grep -E '^\.env\.bak\.[0-9]{8}-[0-9]{6}(-[0-9]+)?$' | sort || true)"
  [ -n "$all" ] || return 0
  n="$(printf '%s\n' "$all" | grep -c .)"
  [ "$n" -gt "$CLI_KEEP_BACKUPS" ] || return 0
  printf '%s\n' "$all" | head -n $((n - CLI_KEEP_BACKUPS)) | while IFS= read -r f; do rm -f "$dir/$f"; done
}

# One copy per command, owner-only like .env itself. A counter keeps two copies in one second apart.
cli_backup_env() {
  local dir stamp f n=1
  dir="$(dirname "$ENV_FILE")"
  stamp="$(date +%Y%m%d-%H%M%S)"
  f="$dir/.env.bak.$stamp"
  while [ -e "$f" ]; do
    n=$((n + 1))
    f="$(printf '%s/.env.bak.%s-%02d' "$dir" "$stamp" "$n")"
  done
  ( umask 077; cp "$ENV_FILE" "$f" ) || return 1
  chmod 600 "$f"
  CLI_BACKUP="$f"
  cli_prune_backups
}

cli_restore_env() {
  local tmp
  [ -n "$CLI_BACKUP" ] || return 1
  tmp="$(mktemp "$ENV_FILE.XXXXXX")" || return 1
  if cat "$CLI_BACKUP" >"$tmp" && chmod 600 "$tmp" && mv -f "$tmp" "$ENV_FILE"; then return 0; fi
  rm -f "$tmp"
  return 1
}

cli_services_for_key() {
  case "$1" in
    APP_* | STATUS_* | HTTP* | PUBLIC_PORT) printf 'caddy api web status' ;;
    PROXY_MODE | TRUSTED_PROXIES | BIND_ADDRESS | CADDY_*) printf 'caddy' ;;
    RETENTION_HISTORY_DAYS | DATABASE_URL | STATTER_CA_FILE | COMPOSE_PROFILES) printf 'api scheduler' ;;
    WORKER_*) printf 'worker scheduler' ;;
    BOOTSTRAP_* | LICENSE_KEY | AWS_*) printf 'api' ;;
    *) printf 'api' ;;
  esac
}

cli_services_for_keys() {
  local all="" k c out=""
  for k in "$@"; do all="$all $(cli_services_for_key "$k")"; done
  for c in caddy api web status worker scheduler; do
    case " $all " in *" $c "*) out="$out $c" ;; esac
  done
  printf '%s' "$out" | sed 's/^ *//; s/ *$//; s/  */ /g'
}

# A failure leaves .env as written.
cli_restart() { # <services>
  local svcs="$1"
  if [ "$NO_RESTART" = true ]; then
    say "Not restarting (--no-restart). Apply with:  $(cli_dc_hint) up -d $svcs"
    return 0
  fi
  if ! cli_docker_ok; then
    say "Docker is not available here. Apply on the server with:  $(cli_dc_hint) up -d $svcs"
    return 0
  fi
  say "Restarting: $svcs"
  # shellcheck disable=SC2086
  dc up -d $svcs || { say "Settings are saved, but 'up -d $svcs' failed; backup: ${CLI_BACKUP:-none}" >&2; return 1; }
}

cfg_reset() { CFG_KEYS=(); CFG_VALS=(); CFG_ACTS=(); CFG_OLDS=(); }

cfg_add_set() { CFG_KEYS+=("$1"); CFG_VALS+=("$2"); CFG_ACTS+=(set); }
cfg_add_unset() { CFG_KEYS+=("$1"); CFG_VALS+=(""); CFG_ACTS+=(unset); }

cfg_drop_noops() {
  local i k v a nk=() nv=() na=() no=() cur
  for ((i = 0; i < ${#CFG_KEYS[@]}; i++)); do
    k="${CFG_KEYS[$i]}"; v="${CFG_VALS[$i]}"; a="${CFG_ACTS[$i]}"
    cur="$(env_get "$k")"
    if [ "$a" = set ] && [ "$cur" = "$v" ] && grep -q "^$k=" "$ENV_FILE" 2>/dev/null; then continue; fi
    if [ "$a" = unset ] && ! grep -q "^$k=" "$ENV_FILE" 2>/dev/null; then continue; fi
    nk+=("$k"); nv+=("$v"); na+=("$a"); no+=("$cur")
  done
  cfg_reset
  for ((i = 0; i < ${#nk[@]}; i++)); do
    CFG_KEYS+=("${nk[$i]}"); CFG_VALS+=("${nv[$i]}"); CFG_ACTS+=("${na[$i]}"); CFG_OLDS+=("${no[$i]}")
  done
}

cfg_preview() {
  local i k
  for ((i = 0; i < ${#CFG_KEYS[@]}; i++)); do
    k="${CFG_KEYS[$i]}"
    if [ "${CFG_ACTS[$i]}" = unset ]; then
      printf '  - %s (was %s)\n' "$k" "$(cli_mask "$k" "${CFG_OLDS[$i]}")"
    else
      printf '  ~ %s: %s -> %s\n' "$k" "$(cli_mask "$k" "${CFG_OLDS[$i]}")" "$(cli_mask "$k" "${CFG_VALS[$i]}")"
    fi
  done
}

cfg_write() {
  local i k
  cli_backup_env || die "could not back up $ENV_FILE"
  for ((i = 0; i < ${#CFG_KEYS[@]}; i++)); do
    k="${CFG_KEYS[$i]}"
    if [ "${CFG_ACTS[$i]}" = unset ]; then
      statter_env_unset "$ENV_FILE" "$k" || { cli_restore_env; die "could not update $ENV_FILE (restored from $CLI_BACKUP)"; }
    else
      statter_env_set "$ENV_FILE" "$k" "${CFG_VALS[$i]}" || { cli_restore_env; die "could not update $ENV_FILE (restored from $CLI_BACKUP)"; }
    fi
  done
}

# 1 = not acceptable, and the old .env is back.
cfg_validate() {
  local out rc=0
  if ! cli_docker_ok; then
    say "Docker is not available: the new settings were not validated."
    return 0
  fi
  out="$(api_cli_validate 2>&1)" || rc=$?
  [ "$rc" -eq 0 ] && return 0
  cli_restore_env || warn "could not restore $ENV_FILE; the previous copy is $CLI_BACKUP"
  printf 'ERROR: the API rejects the new settings; .env was restored from %s\n' "$CLI_BACKUP" >&2
  if printf '%s\n' "$out" | grep -q '^- '; then
    printf '%s\n' "$out" | grep '^- ' >&2
  else
    printf '%s\n' "$out" | tail -n 15 >&2
  fi
  return 1
}

cfg_check_protected() { # <key>
  local why
  case "$1" in
    POSTGRES_PASSWORD | REDIS_PASSWORD | POSTGRES_USER | POSTGRES_DB)
      if [ "$FORCE" != true ]; then
        die "$1 is only read when the database/redis volume is first created. Changing it in .env now would lock the stack out of its own data. Change it inside the service first; pass --force if you know what you are doing."
      fi
      return 0
      ;;
    DATABASE_URL) why="the api and scheduler move to that database: copy the data there first (pg_dump / pg_restore), and keep COMPOSE_PROFILES in step (bundled-db only while DATABASE_URL is empty)" ;;
    JWT_SECRET) why="every signed-in session becomes invalid" ;;
    INTERNAL_API_KEY) why="api, scheduler, worker and every remote regional worker must all get the same new value" ;;
    MONITOR_SECRETS_KEY) why="stored monitor passwords and the license token sealed with the old key become unreadable" ;;
    INTEGRATION_SECRETS_KEYS) why="integration tokens and instance settings secrets (mail, OAuth) sealed with a key you remove from the list become unreadable (keep old keys listed after the new first one)" ;;
    *) return 0 ;;
  esac
  warn "changing $1: $why"
  if [ "$DRY_RUN" = true ]; then return 0; fi
  cli_confirm "Change $1 anyway?" || die "$1 was not changed (re-run with --yes to confirm)"
}

cfg_commit() { # <summary>
  local svcs
  cfg_drop_noops
  if [ "${#CFG_KEYS[@]}" -eq 0 ]; then say "Nothing to change: the settings already have these values."; return 2; fi
  svcs="$(cli_services_for_keys "${CFG_KEYS[@]}")"
  if [ "$DRY_RUN" = true ]; then
    plan "$ENV_FILE would change:"
    cfg_preview
    plan "a backup of .env is made first, then the API validates the result"
    plan "services restarted: $svcs"
    return 2
  fi
  cfg_write
  say "Updated $ENV_FILE (backup: $CLI_BACKUP):"
  cfg_preview
  cfg_validate || exit 1
  cli_restart "$svcs" || exit 1
  return 0
}

help_config() {
  cat <<'EOF'
Usage: statter config <list|get|set|unset> [options]

  list                       print every KEY=VALUE of .env; secrets are shown as ********
  get KEY [--reveal]         print one value (masked unless --reveal)
  set KEY VALUE [KEY VALUE…] set values; KEY=VALUE works too; --stdin reads the single value from stdin
  unset KEY                  remove a key (the default of the compose file applies again)

Options:
  --reveal           get: show a secret
  --stdin            set: read the value from the first line of stdin (keeps it out of the process list)
  --force            allow changing POSTGRES_USER/PASSWORD/DB and REDIS_PASSWORD
  --allow-unknown    accept a key the template and compose file do not mention
  --yes              confirm risky changes (JWT_SECRET, INTERNAL_API_KEY, MONITOR_SECRETS_KEY, INTEGRATION_SECRETS_KEYS)
  --dry-run          show what would change; write nothing, call no docker
  --no-restart       do not restart services; print the command
  --dir <path>       installation directory (default: STATTER_HOME, the script directory, /opt/statter, ~/statter)

Mail, Google/GitHub sign-in and registration are not .env settings: edit them in the web UI
(Settings → Instance).

A change makes a copy .env.bak.<date> (the last 10 are kept), is checked by the API and
undone when it is rejected; then only the affected services are restarted.

Examples:
  statter config list
  statter config set WORKER_CONCURRENCY 20
  printf '%s\n' "$TOKEN" | statter config set --stdin LICENSE_KEY
EOF
}

config_set() {
  local i=0 t k v n
  local use_stdin="$1"
  shift
  cfg_reset
  if [ "$use_stdin" = true ]; then
    [ $# -eq 1 ] || usage_error "--stdin takes exactly one KEY"
    cli_valid_key "$1" || usage_error "'$1' is not a valid key (UPPER_CASE letters, digits, _)"
    cli_read_stdin_line || usage_error "--stdin: nothing was read from stdin"
    cfg_add_set "$1" "$STDIN_VALUE"
  else
    [ $# -ge 1 ] || usage_error "config set needs KEY VALUE"
    n=$#
    local args=("$@")
    while [ "$i" -lt "$n" ]; do
      t="${args[$i]}"
      k="${t%%=*}"
      if [ "$k" != "$t" ] && cli_valid_key "$k"; then
        v="${t#*=}"
        i=$((i + 1))
      else
        cli_valid_key "$t" || usage_error "'$t' is not a valid key (UPPER_CASE letters, digits, _)"
        [ $((i + 1)) -lt "$n" ] || usage_error "$t needs a value (use KEY VALUE or KEY=VALUE)"
        k="$t"
        v="${args[$((i + 1))]}"
        i=$((i + 2))
      fi
      cfg_add_set "$k" "$v"
    done
  fi

  local hint problem
  for ((i = 0; i < ${#CFG_KEYS[@]}; i++)); do
    k="${CFG_KEYS[$i]}"
    if [ "$ALLOW_UNKNOWN" != true ] && ! cli_is_known "$k"; then
      hint="$(cli_suggest_key "$k")"
      printf 'ERROR: unknown key %s.' "$k" >&2
      [ -n "$hint" ] && printf ' Did you mean %s?' "$hint" >&2
      printf ' (--allow-unknown stores it anyway)\n' >&2
      exit 1
    fi
    problem="$(cli_value_problem "${CFG_VALS[$i]}")"
    [ -z "$problem" ] || die "the value of $k $problem"
  done
  for k in "${CFG_KEYS[@]}"; do cfg_check_protected "$k"; done
  cfg_commit
  return 0
}

cmd_config() {
  local sub="" reveal=false use_stdin=false
  CLI_CONTEXT="statter config"
  FORCE=false
  ALLOW_UNKNOWN=false
  POS=()
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
    case "$1" in
      --reveal) reveal=true ;;
      --stdin) use_stdin=true ;;
      --force) FORCE=true ;;
      --allow-unknown) ALLOW_UNKNOWN=true ;;
      -*) usage_error "unknown option: $1" ;;
      *)
        if [ -z "$sub" ]; then sub="$1"; else POS+=("$1"); fi
        ;;
    esac
    shift
  done
  if [ "$WANT_HELP" = true ]; then help_config; exit 0; fi
  [ -n "$sub" ] || usage_error "config needs list, get, set or unset"
  case "$sub" in list | get | set | unset) ;; *) usage_error "unknown config command: $sub" ;; esac
  cli_require_home

  local line k v
  case "$sub" in
    list)
      [ ${#POS[@]} -eq 0 ] || usage_error "config list takes no arguments"
      while IFS= read -r line || [ -n "$line" ]; do
        case "$line" in
          [A-Z]*=*)
            k="${line%%=*}"; v="${line#*=}"
            printf '%s=%s\n' "$k" "$(cli_mask "$k" "$v")"
            ;;
        esac
      done <"$ENV_FILE"
      ;;
    get)
      [ ${#POS[@]} -eq 1 ] || usage_error "config get needs exactly one KEY"
      k="${POS[0]}"
      cli_valid_key "$k" || usage_error "'$k' is not a valid key"
      grep -q "^$k=" "$ENV_FILE" || { printf 'ERROR: %s is not set in %s\n' "$k" "$ENV_FILE" >&2; exit 1; }
      v="$(env_get "$k")"
      if [ "$reveal" = true ]; then printf '%s\n' "$v"; else printf '%s\n' "$(cli_mask "$k" "$v")"; fi
      ;;
    set)
      config_set "$use_stdin" ${POS[@]+"${POS[@]}"}
      ;;
    unset)
      [ ${#POS[@]} -ge 1 ] || usage_error "config unset needs a KEY"
      cfg_reset
      for k in "${POS[@]}"; do
        cli_valid_key "$k" || usage_error "'$k' is not a valid key"
        cfg_check_protected "$k"
        cfg_add_unset "$k"
      done
      cfg_commit
      ;;
  esac
  return 0
}
