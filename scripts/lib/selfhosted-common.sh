#!/usr/bin/env bash
# shellcheck disable=SC2034 # results for the callers (STATTER_KEPT_PASSWORDS, STATTER_*_PORT)
# Source it, do not run it. Secrets are never printed by these functions.
# Written for bash 3.2+ (macOS) and does not rely on the caller's `set -e`.

# ---- Release assets -----------------------------------------------------------------------------
# The one list of the files a release publishes (flat, next to SHA256SUMS) and an installation
# keeps: install.sh downloads, verifies and places them, statter.sh and install.sh source the
# modules in this order, and the tests compare the list with scripts/ and scripts/lib/.
# The modules install.sh sources after this file; it borrows two of the `statter` command's.
STATTER_INSTALL_LIBS="install-core.sh install-inputs.sh install-tui.sh install-progress.sh install-preflight.sh install-release.sh install-env.sh install-stack.sh install-groups.sh install-cmd-install.sh install-cmd-status.sh install-cmd-forget.sh install-cmd-upgrade.sh install-cmd-configure.sh cli-api.sh cli-config.sh"
# The modules statter.sh sources after this file.
STATTER_CLI_LIBS="cli-core.sh cli-api.sh cli-config.sh cli-domain.sh cli-storage.sh cli-license.sh cli-admin.sh cli-ops.sh cli-backup.sh cli-uninstall.sh"
# Next to install.sh in an installation; the template is published without its leading dot.
STATTER_TOP_ASSETS="docker-compose.selfhosted.yml Caddyfile.selfhosted env.selfhosted.example selfhosted-init.sh install.sh statter.sh"

# statter_lib_assets: everything an installation keeps in lib/, each file once.
statter_lib_assets() {
  local f out=" selfhosted-common.sh "
  for f in $STATTER_INSTALL_LIBS $STATTER_CLI_LIBS; do
    case "$out" in *" $f "*) ;; *) out="$out$f " ;; esac
  done
  printf '%s\n' "${out# }" | sed 's/ *$//'
}

statter_release_assets() { printf '%s %s\n' "$STATTER_TOP_ASSETS" "$(statter_lib_assets)"; }

# ---- Worker regions ----------------------------------------------------------------------------
# The shell's copy of MONITOR_REGIONS in packages/utils/src/lib/regions.ts (a script that runs
# under `curl | bash` cannot read TypeScript): one "id|label" per line, in the same order. Adding a
# data center is one line here and one entry there; scripts/tests/test-regions.sh fails on drift.
STATTER_REGIONS='stockholm|Stockholm, Sweden
london|London, United Kingdom
new-york|New York, United States
toronto|Toronto, Canada
singapore|Singapore'
STATTER_DEFAULT_REGION=stockholm

# statter_region_ids: the ids, space-separated, in display order.
statter_region_ids() { printf '%s\n' "$STATTER_REGIONS" | cut -d'|' -f1 | tr '\n' ' ' | sed 's/ *$//'; }
# statter_region_label <id>: the label of one region.
statter_region_label() { printf '%s\n' "$STATTER_REGIONS" | awk -F'|' -v id="$1" '$1 == id { print $2 }'; }
# statter_valid_region <id>: true for a region of the registry.
statter_valid_region() { [ -n "$1" ] && printf '%s\n' "$STATTER_REGIONS" | cut -d'|' -f1 | grep -qx -- "$1"; }

# ---- Output ------------------------------------------------------------------------------------
say() { printf '%s\n' "$*"; }
warn() { printf 'WARNING: %s\n' "$*" >&2; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
plan() { printf '[dry-run] %s\n' "$*"; }
# Exit 2 with where the usage is: CLI_CONTEXT names the `statter` command, install.sh has none.
usage_error() {
  printf 'ERROR: %s\n' "$*" >&2
  if [ -n "${CLI_CONTEXT:-}" ]; then printf 'Run "%s --help" for usage.\n' "$CLI_CONTEXT" >&2
  else printf 'Run with --help for usage.\n' >&2; fi
  exit 2
}

have() { command -v "$1" >/dev/null 2>&1; }

# ---- The terminal -------------------------------------------------------------------------------
# Questions go through the terminal as fd 3, so they work under `curl | bash` and while stdin
# carries a secret. STATTER_TTY=<file> answers them from a file instead (tests). Never with --yes.
TTY_OK=false
REPLY_VALUE=""

tty_open() { # 0 when fd 3 is the terminal
  local dev="${STATTER_TTY:-/dev/tty}"
  [ "${ASSUME_YES:-false}" = true ] && return 1
  if [ "$TTY_OK" != true ]; then
    { : <"$dev"; } 2>/dev/null || return 1
    exec 3<"$dev"
    TTY_OK=true
  fi
  return 0
}

ask() { # <prompt> [default]: the answer in REPLY_VALUE, the default for an empty one
  REPLY_VALUE=""
  if [ -n "${2:-}" ]; then printf '%s [%s] ' "$1" "$2" >&2; else printf '%s ' "$1" >&2; fi
  IFS= read -r REPLY_VALUE <&3 || REPLY_VALUE=""
  [ -n "$REPLY_VALUE" ] || REPLY_VALUE="${2:-}"
}

ask_secret() { # <prompt>: the answer in REPLY_VALUE, not echoed
  REPLY_VALUE=""
  printf '%s ' "$1" >&2
  IFS= read -r -s REPLY_VALUE <&3 || REPLY_VALUE=""
  printf '\n' >&2
}

# ---- Validation ---------------------------------------------------------------------------------
statter_valid_domain() { printf '%s' "$1" | grep -Eq '^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$'; }

# Deliberately stricter than the API's pattern: the value goes into a .env file unquoted.
statter_valid_email() {
  printf '%s' "$1" | grep -Eq '^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$'
}

# A port Statter publishes; below 1024 clashes with the well-known ports.
statter_valid_port() {
  printf '%s' "$1" | grep -Eq '^[1-9][0-9]{3,4}$' && [ "$1" -ge 1024 ] && [ "$1" -le 65535 ]
}

statter_valid_tcp_port() { printf '%s' "$1" | grep -Eq '^[0-9]{1,5}$' && [ "$1" -ge 1 ] && [ "$1" -le 65535 ]; }

statter_valid_ipv4() {
  printf '%s' "$1" | grep -Eq '^(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])(\.(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])){3}$'
}

# The usual text forms: "::" once at most, up to eight groups of 1-4 hex digits, an IPv4 tail
# counting as two; no zone (%eth0), no brackets.
statter_valid_ipv6() {
  local a="$1" last part g n=0 max=8 IFS
  case "$a" in *:*) ;; *) return 1 ;; esac
  case "$a" in *[!0-9A-Fa-f:.]* | *::*::* | *:::*) return 1 ;; esac
  last="${a##*:}"
  case "$last" in *.*) statter_valid_ipv4 "$last" || return 1; a="${a%"$last"}0:0" ;; esac
  case "$a" in *::*) max=7; set -- "${a%%::*}" "${a#*::}" ;; *) set -- "$a" ;; esac
  for part in "$@"; do
    [ -n "$part" ] || continue
    case "$part" in :* | *:) return 1 ;; esac
    IFS=:
    for g in $part; do
      case "$g" in "" | *[!0-9A-Fa-f]*) return 1 ;; esac
      [ "${#g}" -le 4 ] || return 1
      n=$((n + 1))
    done
    unset IFS
  done
  if [ "$max" -eq 8 ]; then [ "$n" -eq 8 ]; else [ "$n" -le 7 ]; fi
}

# statter_valid_cidr <address[/prefix]>: one entry of TRUSTED_PROXIES.
statter_valid_cidr() {
  local addr="${1%/*}" prefix="" max
  case "$1" in */) return 1 ;; */*) prefix="${1#*/}" ;; esac
  if statter_valid_ipv4 "$addr"; then max=32; elif statter_valid_ipv6 "$addr"; then max=128; else return 1; fi
  [ -n "$prefix" ] || return 0
  printf '%s' "$prefix" | grep -Eq '^(0|[1-9][0-9]{0,2})$' && [ "$prefix" -le "$max" ]
}

statter_valid_bucket() { printf '%s' "$1" | grep -Eq '^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$'; }
statter_valid_s3_region() { printf '%s' "$1" | grep -Eq '^[A-Za-z0-9-]+$'; }
statter_valid_url() { printf '%s' "$1" | grep -Eq '^https?://[^[:space:]/][^[:space:]]*$'; } # http(s), no spaces

statter_url_decode() { # <text>: %XX escapes decoded
  local s="${1//\\/\\\\}"
  printf '%b' "${s//%/\\x}"
}

statter_sha256() { # <file>: the hex digest
  if have sha256sum; then
    sha256sum "$1" | cut -d' ' -f1
  elif have shasum; then
    shasum -a 256 "$1" | cut -d' ' -f1
  else
    openssl dgst -sha256 -r "$1" | cut -d' ' -f1
  fi
}

# ---- Secrets and ports of a new .env ------------------------------------------------------------
# 7828 spells "STAT" on a phone keypad. Without a domain the proxy must not take 80/443 from
# whatever else runs on the machine; HTTPS_PORT defaults to the next port (unused over plain http,
# but the compose file still publishes it).
STATTER_QUICKSTART_HTTP_PORT=7828

statter_hex() { openssl rand -hex "$1"; }
statter_b64() { openssl rand -base64 32 | tr -d '\n'; }

# 32 hex characters (128 bits): passes the API's rules (>= 12 characters, not a placeholder)
# and contains nothing a shell, a .env file or a URL could misread.
statter_admin_password() { statter_hex 16; }

# statter_ports_for <domain> [http port] [https port]: sets STATTER_HTTP_PORT, STATTER_HTTPS_PORT
# and STATTER_PUBLIC_PORT. A domain gets 80/443 because Let's Encrypt validates on them. Without
# one, HTTPS defaults to the HTTP port + 1 (or - 1 at the top of the range).
statter_ports_for() {
  if [ -n "${1:-}" ]; then
    STATTER_HTTP_PORT=80
    STATTER_HTTPS_PORT=443
    STATTER_PUBLIC_PORT=""
  else
    STATTER_HTTP_PORT="${2:-$STATTER_QUICKSTART_HTTP_PORT}"
    STATTER_HTTPS_PORT="${3:-$((STATTER_HTTP_PORT + 1))}"
    if [ -z "${3:-}" ] && [ "$STATTER_HTTPS_PORT" -gt 65535 ]; then STATTER_HTTPS_PORT=$((STATTER_HTTP_PORT - 1)); fi
    STATTER_PUBLIC_PORT="$STATTER_HTTP_PORT"
  fi
}

# ---- .env and docker compose of an installation -------------------------------------------------
# The callers set ENV_FILE, COMPOSE_FILE and PROJECT_DIR.

# Never sources the file: it may hold arbitrary text.
statter_env_get() {
  { grep -E "^$2=." "$1" 2>/dev/null || true; } | head -n 1 | cut -d= -f2-
}

env_get() { statter_env_get "$ENV_FILE" "$1"; }

app_url() { # the dashboard address from .env
  local scheme domain port
  scheme="$(env_get APP_SCHEME)"; domain="$(env_get APP_DOMAIN)"; port="$(env_get PUBLIC_PORT)"
  printf '%s://%s%s' "${scheme:-http}" "${domain:-localhost}" "${port:+:$port}"
}

# STATTER_SKIP_DOCKER=1 (tests of install.sh) prints every compose call instead of running it.
docker_enabled() { [ "${STATTER_SKIP_DOCKER:-}" != 1 ]; }

dc() {
  if ! docker_enabled; then say "[skip-docker] docker compose $*"; return 0; fi
  docker compose --project-directory "$PROJECT_DIR" --env-file "$ENV_FILE" -f "$COMPOSE_FILE" "$@"
}

# statter_compose_project <compose file>: the project as compose itself picks it:
# COMPOSE_PROJECT_NAME (environment, then .env), then `name:` of the file. Volumes and containers
# are named after it.
statter_compose_project() {
  local name="${COMPOSE_PROJECT_NAME:-}"
  [ -n "$name" ] || name="$(env_get COMPOSE_PROJECT_NAME)"
  [ -n "$name" ] || name="$(sed -n 's/^name:[[:space:]]*//p' "$1" 2>/dev/null | head -n 1 | tr -d "\"'")"
  printf '%s' "${name:-statter-selfhosted}" | tr '[:upper:]' '[:lower:]'
}

statter_env_set() {
  local file="$1" key="$2" value="$3" tmp line found=false
  tmp="$(mktemp "${file}.XXXXXX")" || return 1
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      "$key="*)
        line="$key=$value"
        found=true
        ;;
    esac
    printf '%s\n' "$line"
  done <"$file" >"$tmp" || { rm -f "$tmp"; return 1; }
  if [ "$found" != true ]; then printf '%s=%s\n' "$key" "$value" >>"$tmp"; fi
  chmod --reference="$file" "$tmp" 2>/dev/null || chmod 600 "$tmp"
  mv -f "$tmp" "$file"
}

statter_env_unset() {
  local file="$1" key="$2" tmp line
  tmp="$(mktemp "${file}.XXXXXX")" || return 1
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      "$key="*) continue ;;
    esac
    printf '%s\n' "$line"
  done <"$file" >"$tmp" || { rm -f "$tmp"; return 1; }
  chmod 600 "$tmp"
  mv -f "$tmp" "$file"
}

statter_missing_keys() {
  local line key
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      [A-Z]*=*)
        key="${line%%=*}"
        # Removed on purpose once the first administrator exists.
        [ "$key" = BOOTSTRAP_ADMIN_PASSWORD ] && continue
        grep -Eq "^#? *$key=" "$2" 2>/dev/null || printf '%s\n' "$key"
        ;;
    esac
  done <"$1"
}

STATTER_KEPT_PASSWORDS=false
# Set by the caller before statter_render_env: KEY=VALUE lines that replace the template's value
# (or are appended), and space-separated keys left out of the file. Values are not checked here.
STATTER_RENDER_SET=""
STATTER_RENDER_DROP=""

statter_render_value() { # <key>: its value in STATTER_RENDER_SET; 1 when it is not there
  local line
  while IFS= read -r line; do
    case "$line" in "$1="*) printf '%s' "${line#*=}"; return 0 ;; esac
  done <<EOF
$STATTER_RENDER_SET
EOF
  return 1
}

# statter_render_env <template> <output> <domain> <admin_email> <admin_password> <image_prefix> <version> [http port] [https port]
# The ports only apply without a domain (see statter_ports_for).
# POSTGRES_PASSWORD and REDIS_PASSWORD of an existing <output> are kept: those services only
# read their password when the volume is first created. Neither is generated when it is in
# STATTER_RENDER_DROP (an external database / redis has no use for it).
statter_render_env() {
  local template="$1" output="$2" domain="${3:-}" admin_email="${4:-}" admin_password="${5:-}"
  local image_prefix="${6:-}" version="${7:-}" http_port="${8:-}" https_port="${9:-}"
  local jwt internal monitor integration pg="" redis="" value
  local old_pg old_redis tmp line key seen=" " old_umask

  jwt="$(statter_hex 32)" || return 1
  internal="$(statter_hex 32)" || return 1
  monitor="$(statter_b64)" || return 1
  integration="k1:$(statter_b64)" || return 1
  case " $STATTER_RENDER_DROP " in *" POSTGRES_PASSWORD "*) ;; *) pg="$(statter_hex 24)" || return 1 ;; esac
  case " $STATTER_RENDER_DROP " in *" REDIS_PASSWORD "*) ;; *) redis="$(statter_hex 24)" || return 1 ;; esac

  statter_ports_for "$domain" "$http_port" "$https_port"

  STATTER_KEPT_PASSWORDS=false
  if [ -e "$output" ]; then
    old_pg="$(statter_env_get "$output" POSTGRES_PASSWORD)"
    old_redis="$(statter_env_get "$output" REDIS_PASSWORD)"
    if [ -n "$old_pg" ] && [ -n "$pg" ]; then pg="$old_pg"; STATTER_KEPT_PASSWORDS=true; fi
    if [ -n "$old_redis" ] && [ -n "$redis" ]; then redis="$old_redis"; STATTER_KEPT_PASSWORDS=true; fi
  fi

  # The file is created with owner-only access before anything is written to it.
  old_umask="$(umask)"
  umask 077
  tmp="$(mktemp "${output}.XXXXXX")" || { umask "$old_umask"; return 1; }
  umask "$old_umask"

  # Line-by-line rewrite instead of sed: base64 values contain "/" and "+".
  while IFS= read -r line || [ -n "$line" ]; do
    key="${line%%=*}"
    case "$line" in
      [A-Z]*=*) case " $STATTER_RENDER_DROP " in *" $key "*) continue ;; esac ;;
    esac
    case "$line" in
      JWT_SECRET=*) line="JWT_SECRET=$jwt" ;;
      INTERNAL_API_KEY=*) line="INTERNAL_API_KEY=$internal" ;;
      MONITOR_SECRETS_KEY=*) line="MONITOR_SECRETS_KEY=$monitor" ;;
      INTEGRATION_SECRETS_KEYS=*) line="INTEGRATION_SECRETS_KEYS=$integration" ;;
      POSTGRES_PASSWORD=*) line="POSTGRES_PASSWORD=$pg" ;;
      REDIS_PASSWORD=*) line="REDIS_PASSWORD=$redis" ;;
      BOOTSTRAP_ADMIN_EMAIL=*) [ -n "$admin_email" ] && line="BOOTSTRAP_ADMIN_EMAIL=$admin_email" ;;
      BOOTSTRAP_ADMIN_PASSWORD=*) [ -n "$admin_password" ] && line="BOOTSTRAP_ADMIN_PASSWORD=$admin_password" ;;
      STATTER_IMAGE_PREFIX=*) [ -n "$image_prefix" ] && line="STATTER_IMAGE_PREFIX=$image_prefix" ;;
      STATTER_VERSION=*) [ -n "$version" ] && line="STATTER_VERSION=$version" ;;
    esac
    if [ -n "$domain" ]; then
      case "$line" in
        APP_SCHEME=*) line="APP_SCHEME=https" ;;
        APP_DOMAIN=*) line="APP_DOMAIN=$domain" ;;
        STATUS_DOMAIN=*) line="STATUS_DOMAIN=status.$domain" ;;
      esac
    fi
    # Set for both modes: the template carries 80/443, which a quick start must not keep.
    case "$line" in
      HTTP_PORT=*) line="HTTP_PORT=$STATTER_HTTP_PORT" ;;
      HTTPS_PORT=*) line="HTTPS_PORT=$STATTER_HTTPS_PORT" ;;
      PUBLIC_PORT=*) line="PUBLIC_PORT=$STATTER_PUBLIC_PORT" ;;
    esac
    case "$line" in
      [A-Z]*=*)
        if value="$(statter_render_value "$key")"; then line="$key=$value"; fi
        seen="$seen$key "
        ;;
    esac
    printf '%s\n' "$line"
  done <"$template" >"$tmp" || { rm -f "$tmp"; return 1; }

  # Optional keys the template may only carry as comments: appended (the last value wins).
  {
    case "$seen" in *" HTTP_PORT "*) ;; *) printf 'HTTP_PORT=%s\n' "$STATTER_HTTP_PORT" ;; esac
    case "$seen" in *" HTTPS_PORT "*) ;; *) printf 'HTTPS_PORT=%s\n' "$STATTER_HTTPS_PORT" ;; esac
    case "$seen" in *" PUBLIC_PORT "*) ;; *) printf 'PUBLIC_PORT=%s\n' "$STATTER_PUBLIC_PORT" ;; esac
    case "$seen" in *" BOOTSTRAP_ADMIN_EMAIL "*) ;; *) [ -n "$admin_email" ] && printf 'BOOTSTRAP_ADMIN_EMAIL=%s\n' "$admin_email" ;; esac
    case "$seen" in *" BOOTSTRAP_ADMIN_PASSWORD "*) ;; *) [ -n "$admin_password" ] && printf 'BOOTSTRAP_ADMIN_PASSWORD=%s\n' "$admin_password" ;; esac
    case "$seen" in *" STATTER_IMAGE_PREFIX "*) ;; *) [ -n "$image_prefix" ] && printf 'STATTER_IMAGE_PREFIX=%s\n' "$image_prefix" ;; esac
    case "$seen" in *" STATTER_VERSION "*) ;; *) [ -n "$version" ] && printf 'STATTER_VERSION=%s\n' "$version" ;; esac
    while IFS= read -r line; do
      case "$line" in
        [A-Z]*=*) case "$seen" in *" ${line%%=*} "*) ;; *) printf '%s\n' "$line" ;; esac ;;
      esac
    done <<EOF
$STATTER_RENDER_SET
EOF
    true
  } >>"$tmp" || { rm -f "$tmp"; return 1; }

  chmod 600 "$tmp" && mv -f "$tmp" "$output" || { rm -f "$tmp"; return 1; }
}

# ---- DNS --------------------------------------------------------------------------------------
# Only the system's resolver is asked (dig/host/getent, as `statter domain set --check-dns`); no
# other service is contacted, so this server's address goes nowhere.

# statter_dns_addrs <name>: its A and AAAA addresses, one per line (lowercase). 0 answered (maybe
# with nothing: the name has no records), 2 no tool to ask, 3 the resolver did not answer in time.
statter_dns_addrs() {
  local out="" t rc=0 line a
  if have dig; then
    for t in A AAAA; do
      rc=0
      line="$(dig +short +time=3 +tries=1 "$t" "$1" 2>/dev/null)" || rc=$?
      case "$line" in *"timed out"* | *"no servers could be reached"*) return 3 ;; esac
      if [ "$rc" -eq 9 ]; then return 3; fi
      out="$out$line"$'\n'
    done
  elif have host; then
    out="$(host -W 3 "$1" 2>/dev/null)" || rc=$?
    case "$out" in *"timed out"* | *"no servers could be reached"*) return 3 ;; esac
    out="$(printf '%s\n' "$out" | sed -n 's/.* has \(IPv6 \)\{0,1\}address //p')"
  elif have getent; then
    # getent has no timeout of its own; exit 2 means "no such name", an answer.
    if have timeout; then
      out="$(timeout 5 getent ahosts "$1" 2>/dev/null)" || rc=$?
      if [ "$rc" -eq 124 ]; then return 3; fi
    else
      out="$(getent ahosts "$1" 2>/dev/null)" || true
    fi
    out="$(printf '%s\n' "$out" | awk '{print $1}')"
  else
    return 2
  fi
  # dig +short also prints the CNAMEs on the way: only addresses are kept.
  printf '%s\n' "$out" | while IFS= read -r a; do
    if statter_valid_ipv4 "$a" || statter_valid_ipv6 "$a"; then printf '%s\n' "$a"; fi
  done | tr '[:upper:]' '[:lower:]' | awk '!seen[$0]++'
  return 0
}

# statter_local_addrs: the addresses of this machine's own interfaces, one per line (no loopback).
statter_local_addrs() {
  {
    if have ip; then
      ip -o addr show 2>/dev/null | awk '{print $4}' | sed 's,/.*,,'
    elif hostname -I >/dev/null 2>&1; then
      hostname -I 2>/dev/null | tr ' ' '\n'
    elif command -v ifconfig >/dev/null 2>&1 || [ -x /sbin/ifconfig ]; then
      "$(command -v ifconfig 2>/dev/null || echo /sbin/ifconfig)" 2>/dev/null | awk '$1 == "inet" || $1 == "inet6" {print $2}' | sed 's/^addr://; s/%.*//'
    fi
  } | tr '[:upper:]' '[:lower:]' | grep -Ev '^(127\.|::1$|$)' | awk '!seen[$0]++' || true
}

# statter_public_addr <address>: true unless it is private, link-local, CGNAT or loopback.
statter_public_addr() {
  case "$1" in
    10.* | 127.* | 169.254.* | 192.168.* | 172.1[6-9].* | 172.2[0-9].* | 172.3[01].* | ::1 | fe80:* | fc* | fd*) return 1 ;;
    100.6[4-9].* | 100.[7-9][0-9].* | 100.1[01][0-9].* | 100.12[0-7].*) return 1 ;;
  esac
  return 0
}

# The one place a generated secret is shown.
statter_print_admin_box() {
  cat <<EOF

  ┌──────────────────────────────────────────────────────────────────────┐
  │  FIRST ADMINISTRATOR — SAVE THIS NOW, IT WILL NOT BE SHOWN AGAIN     │
  │                                                                      │
  │    email:     $1
  │    password:  $2
  │                                                                      │
  │  The password is also in .env as BOOTSTRAP_ADMIN_PASSWORD. Once you  │
  │  have signed in, remove it:  install.sh forget-admin-password        │
  └──────────────────────────────────────────────────────────────────────┘

EOF
}
