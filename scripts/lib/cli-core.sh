#!/usr/bin/env bash
# Source it, do not run it.
# Written for bash 3.2+ (macOS) and does not rely on the caller's `set -e`.

ASSUME_YES=false
DRY_RUN=false
NO_RESTART=false
WANT_HELP=false
DIR_ARG=""
CLI_SHIFT=0
CLI_CONTEXT="statter"
POS=()

HOME_DIR=""
MODE=""
PROJECT_DIR=""
COMPOSE_FILE=""
ENV_FILE=""
TEMPLATE=""

TTY_OPEN=false
REPLY_VALUE=""
STDIN_VALUE=""

say() { printf '%s\n' "$*"; }
warn() { printf 'WARNING: %s\n' "$*" >&2; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
plan() { printf '[dry-run] %s\n' "$*"; }
usage_error() { printf 'ERROR: %s\nRun "%s --help" for usage.\n' "$1" "$CLI_CONTEXT" >&2; exit 2; }

# Sets CLI_SHIFT to the number of arguments consumed.
cli_take_common() {
  CLI_SHIFT=0
  case "${1:-}" in
    --dir)
      [ $# -ge 2 ] || usage_error "--dir needs a value"
      DIR_ARG="$2"
      CLI_SHIFT=2
      ;;
    --yes | -y) ASSUME_YES=true; CLI_SHIFT=1 ;;
    --dry-run) DRY_RUN=true; CLI_SHIFT=1 ;;
    --no-restart) NO_RESTART=true; CLI_SHIFT=1 ;;
    -h | --help) WANT_HELP=true; CLI_SHIFT=1 ;;
  esac
}

cli_need_value() { # <option> <argc-left>
  [ "$2" -ge 2 ] || usage_error "$1 needs a value"
}

cli_try_home() {
  local d="$1"
  if [ -f "$d/.env" ] && [ -f "$d/docker-compose.yml" ]; then
    MODE=release
    PROJECT_DIR="$d"
    COMPOSE_FILE="$d/docker-compose.yml"
  elif [ -f "$d/infra/docker/.env" ] && [ -f "$d/infra/docker/docker-compose.selfhosted.yml" ]; then
    MODE=clone
    PROJECT_DIR="$d/infra/docker"
    COMPOSE_FILE="$PROJECT_DIR/docker-compose.selfhosted.yml"
  elif [ -f "$d/.env" ] && [ -f "$d/docker-compose.selfhosted.yml" ]; then
    MODE=clone
    PROJECT_DIR="$d"
    COMPOSE_FILE="$d/docker-compose.selfhosted.yml"
  else
    return 1
  fi
  HOME_DIR="$d"
  ENV_FILE="$PROJECT_DIR/.env"
  TEMPLATE="$PROJECT_DIR/.env.selfhosted.example"
  return 0
}

# An explicit choice (--dir, then STATTER_HOME) must be valid; there is no silent fallback.
cli_find_home() {
  local d tried=""
  if [ -n "$DIR_ARG" ]; then
    cli_try_home "$DIR_ARG" && return 0
    tried="$DIR_ARG"
  elif [ -n "${STATTER_HOME:-}" ]; then
    cli_try_home "$STATTER_HOME" && return 0
    tried="$STATTER_HOME"
  else
    for d in "$SCRIPT_DIR" "$(dirname "$SCRIPT_DIR")" /opt/statter "${HOME:-/nonexistent}/statter"; do
      tried="$tried $d"
      cli_try_home "$d" && return 0
    done
  fi
  return 1
}

cli_require_home() {
  local where="${DIR_ARG:-${STATTER_HOME:-}}"
  cli_find_home && return 0
  if [ -z "$where" ]; then where="the script directory, /opt/statter or ~/statter"; fi
  printf 'ERROR: no Statter installation found in %s (it needs .env and docker-compose.yml).\n' "$where" >&2
  printf 'Pass --dir <path> or set STATTER_HOME. To install: curl -sSL https://statter.space/install.sh | sudo bash\n' >&2
  exit 1
}

# Questions go through the terminal, so they work when stdin carries a secret.
# STATTER_TTY lets a test feed answers from a file.
cli_tty_ready() {
  local dev="${STATTER_TTY:-/dev/tty}"
  [ "$ASSUME_YES" = true ] && return 1
  if [ "$TTY_OPEN" != true ]; then
    { : <"$dev"; } 2>/dev/null || return 1
    exec 3<"$dev"
    TTY_OPEN=true
  fi
  return 0
}

cli_ask() { # <prompt> [default]: answer in REPLY_VALUE
  REPLY_VALUE=""
  if [ -n "${2:-}" ]; then printf '%s [%s] ' "$1" "$2" >&2; else printf '%s ' "$1" >&2; fi
  IFS= read -r REPLY_VALUE <&3 || REPLY_VALUE=""
  [ -n "$REPLY_VALUE" ] || REPLY_VALUE="${2:-}"
}

cli_ask_secret() { # <prompt>: answer in REPLY_VALUE, not echoed
  REPLY_VALUE=""
  printf '%s ' "$1" >&2
  IFS= read -r -s REPLY_VALUE <&3 || REPLY_VALUE=""
  printf '\n' >&2
}

cli_confirm() {
  [ "$ASSUME_YES" = true ] && return 0
  cli_tty_ready || return 1
  cli_ask "$1 [y/N]"
  case "$REPLY_VALUE" in y | Y | yes | YES) return 0 ;; *) return 1 ;; esac
}

# First line of stdin into STDIN_VALUE; 1 when there is none. Secrets arrive this way, never as arguments.
cli_read_stdin_line() {
  STDIN_VALUE=""
  IFS= read -r STDIN_VALUE || [ -n "$STDIN_VALUE" ] || return 1
  STDIN_VALUE="${STDIN_VALUE%$'\r'}"
  [ -n "$STDIN_VALUE" ]
}

cli_valid_key() { printf '%s' "$1" | grep -Eq '^[A-Z][A-Z0-9_]*$'; }

# Why the value cannot be stored in a .env file safely; empty output = fine.
cli_value_problem() {
  case "$1" in
    *$'\n'* | *$'\r'*) printf 'contains a line break' ; return 0 ;;
    *'$'*) printf 'contains "$", which docker compose would expand inside .env' ; return 0 ;;
    *' #'*) printf 'contains " #", which starts a comment in .env' ; return 0 ;;
    \'* | \"*) printf 'starts with a quote, which docker compose would strip' ; return 0 ;;
  esac
  return 0
}

cli_is_secret() {
  case "$1" in
    *_PUBLIC_*) return 1 ;;
    *SECRET* | *PASSWORD* | *KEY* | *TOKEN*) return 0 ;;
  esac
  return 1
}

cli_mask() { # <key> <value>
  if [ -n "$2" ] && cli_is_secret "$1"; then printf '********'; else printf '%s' "$2"; fi
}

cli_env_get() { statter_env_get "$ENV_FILE" "$1"; }

cli_lower() { printf '%s' "$1" | tr '[:upper:]' '[:lower:]'; }

cli_public_port_suffix() {
  local p
  p="$(cli_env_get PUBLIC_PORT)"
  [ -n "$p" ] && printf ':%s' "$p"
  return 0
}

cli_app_url() {
  printf '%s://%s%s' "$(cli_env_get APP_SCHEME | sed 's/^$/http/')" "$(cli_env_get APP_DOMAIN | sed 's/^$/localhost/')" "$(cli_public_port_suffix)"
}
