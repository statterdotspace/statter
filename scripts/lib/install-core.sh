#!/usr/bin/env bash
# shellcheck disable=SC2034 # the modules share their globals (install-core.sh): shellcheck sees one file
# Source it, do not run it: install.sh loads it (see STATTER_INSTALL_LIBS in selfhosted-common.sh).
# State, output helpers, paths and the command dispatch (install_main) of install.sh.
# STATTER_REPO, STATTER_RELEASE_BASE, SCRIPT_DIR and WORK_DIR belong to install.sh itself.

DEFAULT_IMAGE_PREFIX="ghcr.io/$(printf '%s' "${STATTER_REPO%%/*}" | tr '[:upper:]' '[:lower:]')/statter"
IMAGE_PREFIX="${STATTER_IMAGE_PREFIX:-$DEFAULT_IMAGE_PREFIX}"
WAIT_TIMEOUT="${STATTER_WAIT_TIMEOUT:-300}"

CMD="install"
DIR=""
DOMAIN=""
HTTP_PORT=""
HTTPS_PORT=""
BEHIND_PROXY=false
TRUSTED_PROXIES=""
ALLOW_ANY_PROXY=false
PROXY_HOPS=""
PUBLIC_SCHEME=""
BIND_ADDRESS=""
ADMIN_EMAIL=""
WORKER_REGION=""
WORKER_CONCURRENCY=""
ALLOW_PRIVATE=false
S3_BUCKET=""
S3_REGION=""
S3_ENDPOINT=""
S3_PUBLIC_ENDPOINT=""
S3_PATH_STYLE=""
S3_KEY_ID=""
# Secrets come from the environment (or hidden screens), never from arguments.
S3_SECRET="${STATTER_S3_SECRET_KEY:-}"
DATABASE_URL="${STATTER_DATABASE_URL:-}"
REDIS_URL="${STATTER_REDIS_URL:-}"
unset STATTER_S3_SECRET_KEY STATTER_DATABASE_URL STATTER_REDIS_URL
URL_SCHEME=""; URL_USER=""; URL_PASS=""; URL_HOST=""; URL_PORT=""; URL_PATH=""; URL_QUERY=""; URL_ERR=""
TUI_VALID_ERR=""
VERSION="latest"
ASSUME_YES=false
INSTALL_DOCKER=false
DRY_RUN=false
LOCAL=false
FORCE=false
NO_BOOTSTRAP=false
NO_BACKUP=false
BUILD_ONLY=false
REBUILD=false
RESET_DATA=false
BUILD_IMAGES=true
TUI_TITLE="Installing Statter"
TUI_PS_PID=""
TUI_CAUSE=""
TUI_CAUSE_TITLE=""

CLI_HINT=""
REPO_ROOT=""
PASSED_FLAGS=" "
TUI_ON=false
TUI_DONE=false
TUI_COLS=80
TUI_ROWS=24
TUI_BUF=""
TUI_N=0
TUI_KEY=""
TUI_CHOICE=0
TUI_STTY=""
TUI_NARROW=false
TUI_W=72
TUI_TOP=0
TUI_FW=66
TUI_FIELD_LW=20
TUI_COMPACT=0
TUI_LOGO_ON=false
TUI_LOGO_CACHE=""
TUI_FRAMES=('|')
TUI_FRAME=0
TUI_OK="+"; TUI_BAD="x"; TUI_FULL="#"; TUI_SHADE="-"; TUI_HR="-"; TUI_DOT="."
TUI_CAPTURE=false
TUI_LOG=""
TUI_STEP=""
TUI_STEP_PID=""
TUI_SPIN_PID=""
TUI_RESIZED=false
TUI_DIRTY=false
TUI_KEEP_LOG=false
TUI_INTERRUPTED=false
TUI_DONE_TEXT=""
TUI_BLOCK=()
TUI_BLOCK_N=0
TUI_MENU_MINW=0
PREFLIGHT=""
PREFLIGHT_STOP=false
PREFLIGHT_DONE=false
TUI_HDR_ROW=1
TUI_HDR_COL=1
TUI_BUILD_SERVICES=""
C_OFF=""; C_BOLD=""; C_REV=""; C_DIM=""; C_BLUE=""; C_GREEN=""; C_RED=""; C_YELLOW=""
TUI_MENU_PRE=""
TUI_YES_DESC=""
TUI_NO_DESC=""
# configure: the groups run with the current values (CUR_*) as their defaults; G_* = group edited.
TUI_CONFIGURE=false
SET_DIRECT=false
NO_PRIVATE=false
NO_STORAGE=false
BUNDLED_DB=false
BUNDLED_REDIS=false
G_PROXY=false; G_NET=false; G_STORAGE=false; G_WORKERS=false; G_DB=false
CUR_BEHIND=false; CUR_SCHEME=""; CUR_DOMAIN=""; CUR_TRUSTED=""; CUR_HOPS=""; CUR_BIND=""
CUR_HTTP=""; CUR_HTTPS=""; CUR_BUCKET=""; CUR_DB=""; CUR_REDIS=""
CH_KEYS=(); CH_OLD=(); CH_NEW=()
CFG_SVCS=""
GENERATED_ADMIN_PASSWORD=""
PROBLEMS=0
WAIT_FAILED=false

COMPOSE_FILE=""
PROJECT_DIR=""
ENV_FILE=""
TEMPLATE=""

# A failed check stops a real run; a dry run reports it and carries on.
problem() {
  if [ "$DRY_RUN" = true ]; then
    printf '[dry-run] would fail: %s\n' "$*"
    PROBLEMS=$((PROBLEMS + 1))
  else
    die "$*"
  fi
}

# A finding about the machine before anything starts (RAM, a busy port, unverified downloads). In
# a plain run it is a warning on stderr. With the screens up it is held back for preflight_review
# ("Before we start") and written to the log as NOTICE, so it never reaches the final screen.
preflight_warn() {
  local nl=$'\n'
  if [ "$TUI_CAPTURE" = true ] && [ "$PREFLIGHT_DONE" != true ]; then
    PREFLIGHT="${PREFLIGHT:+$PREFLIGHT$nl}$1"
    printf 'NOTICE: %s\n' "$1"
    return 0
  fi
  warn "$1"
}

# The same for a remark that is not worth a screen of its own: with the screens up it only goes to
# the log.
preflight_note() {
  if [ "$TUI_CAPTURE" = true ]; then printf 'NOTICE: %s\n' "$1"; return 0; fi
  warn "$1"
}

# A failed or interrupted install with the screens up shows what failed and keeps its log.
cleanup() {
  local rc=$?
  tui_stop_bg
  if [ "$TUI_CAPTURE" = true ]; then
    tui_capture_end
    if [ "$rc" -ne 0 ]; then tui_fail_screen; fi
  fi
  tui_restore
  if [ -n "$WORK_DIR" ] && [ -d "$WORK_DIR" ]; then
    if [ "$TUI_KEEP_LOG" = true ]; then
      find "$WORK_DIR" -mindepth 1 -maxdepth 1 ! -name install.log -exec rm -rf {} + 2>/dev/null || true
    else
      rm -rf "$WORK_DIR"
    fi
  fi
}

ask_yes_no() {
  local answer
  if [ "$TTY_OK" != true ]; then [ "$2" = y ]; return; fi
  if [ "$TUI_CAPTURE" = true ]; then tui_confirm "$1" "$2"; return; fi
  ask "$1"
  answer="${REPLY_VALUE:-$2}"
  case "$answer" in y | Y | yes | YES) return 0 ;; *) return 1 ;; esac
}

default_dir() {
  if [ "$(id -u)" -eq 0 ]; then printf '/opt/statter'; else printf '%s/statter' "$HOME"; fi
}

make_work_dir() {
  if [ -z "$WORK_DIR" ]; then WORK_DIR="$(mktemp -d "${TMPDIR:-/tmp}/statter-install.XXXXXX")"; fi
}

dc_hint() {
  if [ "$LOCAL" = true ] && [ "$PROJECT_DIR" != "$DIR" ]; then
    printf 'docker compose --project-directory %s --env-file %s -f %s' "$PROJECT_DIR" "$ENV_FILE" "$COMPOSE_FILE"
  elif [ "$LOCAL" = true ]; then
    printf 'docker compose -f %s' "$COMPOSE_FILE"
  else
    printf 'cd %s && docker compose' "$DIR"
  fi
}

set_paths() {
  if [ "$LOCAL" = true ]; then
    [ -n "$REPO_ROOT" ] || die "--local must run from a clone: scripts/install.sh --local"
    PROJECT_DIR="$REPO_ROOT/infra/docker"
    COMPOSE_FILE="$PROJECT_DIR/docker-compose.selfhosted.yml"
    TEMPLATE="$PROJECT_DIR/.env.selfhosted.example"
    [ -n "$DIR" ] || DIR="$PROJECT_DIR"
  else
    [ -n "$DIR" ] || DIR="$(default_dir)"
    PROJECT_DIR="$DIR"
    COMPOSE_FILE="$DIR/docker-compose.yml"
    TEMPLATE="$DIR/.env.selfhosted.example"
  fi
  ENV_FILE="$DIR/.env"
}

# What a person types to reach the stack: `cd <dir> && docker compose` for a release install; for
# --local the compose project name (fixed in the compose file), which works from any directory.
tui_dc_short() {
  if [ "$LOCAL" != true ]; then printf 'cd %s && docker compose' "$(tui_tilde "$DIR")"; return 0; fi
  printf 'docker compose -p %s' "$(statter_compose_project "$COMPOSE_FILE")"
}

self_hint() {
  if [ "$LOCAL" = true ]; then printf 'scripts/install.sh --local'
  else printf 'sudo bash %s/install.sh' "$DIR"; fi
}

cli_hint() {
  if [ "$LOCAL" = true ]; then printf 'scripts/statter.sh'
  elif [ -n "$CLI_HINT" ]; then printf '%s' "$CLI_HINT"
  fi
  return 0
}

require_installation() {
  check_platform
  set_paths
  [ -f "$ENV_FILE" ] || die "no installation found in $DIR (missing .env). Use --dir <path>."
  [ -f "$COMPOSE_FILE" ] || die "no docker-compose file at $COMPOSE_FILE. Use --dir <path>."
}

# Called by main() of install.sh once every module is loaded.
install_main() {
  trap cleanup EXIT
  trap 'TUI_INTERRUPTED=true; exit 1' INT TERM HUP
  umask 077
  if [ -n "$SCRIPT_DIR" ] && [ -f "$SCRIPT_DIR/../infra/docker/docker-compose.selfhosted.yml" ]; then REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"; fi

  parse_args "$@"
  case "$CMD" in
    install) if [ "$BUILD_ONLY" = true ]; then cmd_build_only; else cmd_install; fi ;;
    upgrade) cmd_upgrade ;;
    status) cmd_status ;;
    configure) cmd_configure ;;
    forget-admin-password) cmd_forget_admin_password ;;
  esac
}
