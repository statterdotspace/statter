#!/usr/bin/env bash
#   curl -sSL https://statter.space/install.sh | sudo bash
#   curl -sSL https://statter.space/install.sh | sudo bash -s -- \
#     --domain statter.example.com --admin-email you@example.com --version 1.0.0
#
# Safer: download, read, then run.
#   curl -sSLo install.sh https://statter.space/install.sh && less install.sh && sudo bash install.sh
#
# Usage: install.sh [install|upgrade|status|forget-admin-password] [options]
#
#   --dir <path>            install directory (default /opt/statter, or ~/statter without root)
#   --domain <host>         public hostname; https with automatic certificates, plus
#                           status.<host>; takes ports 80 and 443. Default: plain http on
#                           http://localhost:7828 (a non-standard port, so 80/443 stay free)
#   --port <n>              without --domain: serve on http://localhost:<n> (1024-65534; n+1 is
#                           published too). Only for a new .env
#   --admin-email <email>   first administrator; a password is generated and shown once
#   --no-bootstrap-admin    knowingly skip it: the first person to register becomes the admin
#   --version <x.y.z|latest>  release to install (default latest)
#   --yes                   never ask; use flags and defaults
#   --install-docker        install Docker with https://get.docker.com when it is missing
#   --dry-run               print what would happen; change and download nothing
#   --local                 use the files of the clone this script runs from and build the images
#                           (for trying a checkout before any release exists); needs no root
#   --force                 install: overwrite an existing .env (backs it up first; ENCRYPTION KEYS
#                           CHANGE). Upgrade: not used
#   --no-backup             upgrade: skip the pg_dump
#
# Environment: STATTER_REPO (default statterdotspace/statter), STATTER_RELEASE_BASE,
# STATTER_IMAGE_PREFIX, STATTER_WAIT_TIMEOUT (seconds, default 300), STATTER_BIN_DIR (where the
# `statter` command is linked; default /usr/local/bin).
#
# After the installation `statter help` manages the instance (mail, domain, config, license, ...)
# without editing .env by hand; `statter upgrade` runs this script's upgrade.
# Test only: STATTER_SKIP_DOCKER=1 skips every docker call and the port check, so the file
# handling can be exercised on a machine without Docker.
#
# Nothing downloaded is ever passed to eval. Files are fetched into a temporary directory,
# checked against SHA256SUMS and only then moved into the install directory.
# Everything runs from main(), at the end: a truncated download executes nothing.
set -euo pipefail

STATTER_REPO="${STATTER_REPO:-statterdotspace/statter}"
STATTER_RELEASE_BASE="${STATTER_RELEASE_BASE:-https://github.com/${STATTER_REPO}/releases/download}"
DEFAULT_IMAGE_PREFIX="ghcr.io/$(printf '%s' "${STATTER_REPO%%/*}" | tr '[:upper:]' '[:lower:]')/statter"
IMAGE_PREFIX="${STATTER_IMAGE_PREFIX:-$DEFAULT_IMAGE_PREFIX}"
WAIT_TIMEOUT="${STATTER_WAIT_TIMEOUT:-300}"
RELEASE_ASSETS="docker-compose.selfhosted.yml Caddyfile.selfhosted env.selfhosted.example selfhosted-init.sh selfhosted-common.sh install.sh"
# The `statter` command. Older releases lack these, so they are fetched all-or-nothing.
CLI_ASSETS="statter.sh cli-core.sh cli-api.sh cli-config.sh cli-mail.sh cli-domain.sh cli-storage.sh cli-oauth.sh cli-license.sh cli-admin.sh"

CMD="install"
DIR=""
DOMAIN=""
PORT=""
ADMIN_EMAIL=""
VERSION="latest"
ASSUME_YES=false
INSTALL_DOCKER=false
DRY_RUN=false
LOCAL=false
FORCE=false
NO_BOOTSTRAP=false
NO_BACKUP=false

WORK_DIR=""
CLI_STAGED=false
STAGED_ASSETS=""
CLI_HINT=""
SCRIPT_DIR=""
REPO_ROOT=""
LIB_LOADED=false
TTY_OK=false
GENERATED_ADMIN_PASSWORD=""
PROBLEMS=0
WAIT_FAILED=false

COMPOSE_FILE=""
PROJECT_DIR=""
ENV_FILE=""
TEMPLATE=""

say() { printf '%s\n' "$*"; }
warn() { printf 'WARNING: %s\n' "$*" >&2; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
plan() { printf '[dry-run] %s\n' "$*"; }
usage_error() { printf 'ERROR: %s\nRun with --help for usage.\n' "$*" >&2; exit 2; }

# A failed check stops a real run; a dry run reports it and carries on.
problem() {
  if [ "$DRY_RUN" = true ]; then
    printf '[dry-run] would fail: %s\n' "$*"
    PROBLEMS=$((PROBLEMS + 1))
  else
    die "$*"
  fi
}

usage() { sed -n '2,/^set -euo/p' "${BASH_SOURCE[0]:-/dev/null}" 2>/dev/null | sed '$d' | sed 's/^# \{0,1\}//' || true; }

cleanup() {
  if [ -n "$WORK_DIR" ] && [ -d "$WORK_DIR" ]; then rm -rf "$WORK_DIR"; fi
}

docker_enabled() { [ "${STATTER_SKIP_DOCKER:-}" != 1 ]; }

# Under `curl | bash` stdin is the script, so questions go through the terminal.
detect_tty() {
  if [ "$ASSUME_YES" != true ] && { : </dev/tty; } 2>/dev/null; then TTY_OK=true; fi
}

ask() { # ask <prompt>: answer in $REPLY_VALUE
  REPLY_VALUE=""
  printf '%s ' "$1" >&2
  IFS= read -r REPLY_VALUE </dev/tty || REPLY_VALUE=""
}

ask_yes_no() {
  local answer
  if [ "$TTY_OK" != true ]; then [ "$2" = y ]; return; fi
  ask "$1"
  answer="${REPLY_VALUE:-$2}"
  case "$answer" in y | Y | yes | YES) return 0 ;; *) return 1 ;; esac
}

have() { command -v "$1" >/dev/null 2>&1; }

fetch() {
  curl --proto '=https' --tlsv1.2 -fsSL --retry 3 --connect-timeout 15 --max-time 300 -o "$2" "$1"
}

sha256_of() { openssl dgst -sha256 -r "$1" | cut -d' ' -f1; }

lib_path() { printf '%s/lib/selfhosted-common.sh' "$SCRIPT_DIR"; }

default_dir() {
  if [ "$(id -u)" -eq 0 ]; then printf '/opt/statter'; else printf '%s/statter' "$HOME"; fi
}

make_work_dir() {
  if [ -z "$WORK_DIR" ]; then WORK_DIR="$(mktemp -d "${TMPDIR:-/tmp}/statter-install.XXXXXX")"; fi
}

dc() {
  if ! docker_enabled; then say "[skip-docker] docker compose $*"; return 0; fi
  docker compose --project-directory "$PROJECT_DIR" --env-file "$ENV_FILE" -f "$COMPOSE_FILE" "$@"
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

env_get() {
  { grep -E "^$1=." "$ENV_FILE" 2>/dev/null || true; } | head -n 1 | cut -d= -f2-
}

app_url() {
  local scheme domain port
  scheme="$(env_get APP_SCHEME)"; domain="$(env_get APP_DOMAIN)"; port="$(env_get PUBLIC_PORT)"
  printf '%s://%s%s' "${scheme:-http}" "${domain:-localhost}" "${port:+:$port}"
}

check_port_flag() {
  [ -n "$PORT" ] || return 0
  case "$DOMAIN" in
    "" | localhost | LOCALHOST) ;;
    *) usage_error "--port cannot be combined with --domain: certificates are issued over ports 80 and 443, which must stay free for Statter" ;;
  esac
}

parse_args() {
  case "${1:-}" in
    install | upgrade | status | forget-admin-password) CMD="$1"; shift ;;
  esac
  while [ $# -gt 0 ]; do
    case "$1" in
      --dir | --domain | --port | --admin-email | --version)
        [ $# -ge 2 ] || usage_error "$1 needs a value"
        case "$1" in
          --dir) DIR="$2" ;;
          --domain) DOMAIN="$2" ;;
          --port) PORT="$2" ;;
          --admin-email) ADMIN_EMAIL="$2" ;;
          --version) VERSION="$2" ;;
        esac
        shift
        ;;
      --yes | -y) ASSUME_YES=true ;;
      --install-docker) INSTALL_DOCKER=true ;;
      --dry-run) DRY_RUN=true ;;
      --local) LOCAL=true ;;
      --force) FORCE=true ;;
      --no-bootstrap-admin) NO_BOOTSTRAP=true ;;
      --no-backup) NO_BACKUP=true ;;
      -h | --help) usage; exit 0 ;;
      *) usage_error "unknown argument: $1" ;;
    esac
    shift
  done

  VERSION="${VERSION#v}"
  if [ "$VERSION" != latest ] && ! printf '%s' "$VERSION" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.]+)?$'; then
    usage_error "--version must look like 1.2.3 or be 'latest'"
  fi
  if [ -n "$ADMIN_EMAIL" ] && [ "$NO_BOOTSTRAP" = true ]; then
    usage_error "--admin-email and --no-bootstrap-admin contradict each other"
  fi
  check_port_flag
  if ! printf '%s' "$IMAGE_PREFIX" | grep -Eq '^[a-z0-9][a-z0-9._/-]*$'; then
    usage_error "STATTER_IMAGE_PREFIX is not a valid image name prefix"
  fi
}

check_platform() {
  case "$(uname -s)" in
    Linux) ;;
    Darwin)
      if [ "$LOCAL" != true ] && [ "$DRY_RUN" != true ]; then
        die "macOS is only supported with --local or --dry-run. Run the installer on a Linux server."
      fi
      ;;
    *) die "unsupported OS: $(uname -s)" ;;
  esac
}

check_tools() {
  have openssl || problem "openssl is required"
  if [ "$LOCAL" != true ]; then have curl || problem "curl is required"; fi
}

check_memory() {
  local mb=""
  if [ -r /proc/meminfo ]; then
    mb="$(awk '/^MemTotal:/ {print int($2 / 1024)}' /proc/meminfo)"
  elif have sysctl; then
    mb="$(sysctl -n hw.memsize 2>/dev/null | awk '{print int($1 / 1048576)}')"
  fi
  if [ -z "$mb" ]; then warn "could not read the amount of RAM; Statter needs about 2 GB"; return 0; fi
  if [ "$mb" -lt 1800 ]; then warn "only ${mb} MB of RAM; Statter needs about 2 GB and may be killed or fail to build"; fi
}

port_busy() { # 0 busy, 1 free, 2 unknown
  if have ss; then
    ss -ltn 2>/dev/null | awk -v p=":$1" 'NR > 1 && $4 ~ (p "$") {f = 1} END {exit !f}' && return 0
    return 1
  fi
  if have lsof; then
    [ -n "$(lsof -nP -iTCP:"$1" -sTCP:LISTEN -t 2>/dev/null)" ] && return 0
    return 1
  fi
  return 2
}

# Runs only for a new .env (or --force), so the ports are the ones about to be written.
check_ports() {
  local port rc
  docker_enabled || return 0
  if [ "$LIB_LOADED" != true ]; then plan "port check skipped: the release files are not downloaded in a dry run"; return 0; fi
  statter_ports_for "$DOMAIN" "$PORT"
  for port in "$STATTER_HTTP_PORT" "$STATTER_HTTPS_PORT"; do
    rc=0
    port_busy "$port" || rc=$?
    case "$rc" in
      0)
        if [ -n "$DOMAIN" ]; then
          problem "port $port is already in use; certificates need 80 and 443 free (find it: ss -ltnp | grep :$port)"
        else
          warn "port $port is already in use; re-run with --port <n> (n and n+1 must be free), or change it later with: statter config set HTTP_PORT <n> HTTPS_PORT <n+1> PUBLIC_PORT <n>"
        fi
        ;;
      2) warn "neither ss nor lsof found; could not check port $port" ;;
    esac
  done
}

check_writable() {
  if [ "$DRY_RUN" = true ]; then return 0; fi
  mkdir -p "$DIR" 2>/dev/null || die "cannot create $DIR (try sudo, or --dir in your home directory)"
  [ -w "$DIR" ] || die "no write access to $DIR"
}

install_docker() {
  [ "$(id -u)" -eq 0 ] || { problem "installing Docker needs root: re-run with sudo"; return 0; }
  have curl || { problem "curl is required to download the Docker installer"; return 0; }
  if [ "$DRY_RUN" = true ]; then
    plan "download https://get.docker.com and run it (installs Docker Engine and the compose plugin)"
    return 0
  fi
  make_work_dir
  say "Installing Docker with the official script from https://get.docker.com ..."
  fetch https://get.docker.com "$WORK_DIR/get-docker.sh"
  sh "$WORK_DIR/get-docker.sh"
}

check_docker() {
  docker_enabled || { say "[skip-docker] docker checks skipped"; return 0; }
  if ! have docker; then
    if [ "$INSTALL_DOCKER" = true ] || ask_yes_no "Docker is not installed. Install it with the official script from https://get.docker.com? [y/N]" n; then
      install_docker
      if [ "$DRY_RUN" = true ]; then return 0; fi
    else
      problem "docker is not installed. Install it (https://docs.docker.com/engine/install/) or re-run with --install-docker"
      return 0
    fi
  fi
  if ! docker compose version >/dev/null 2>&1; then
    problem "the 'docker compose' plugin is missing (https://docs.docker.com/compose/install/linux/)"
    return 0
  fi
  if ! docker info >/dev/null 2>&1; then
    problem "cannot talk to the Docker daemon. Is it running? Are you root or in the 'docker' group?"
  fi
}

resolve_version() {
  local final
  [ "$LOCAL" = true ] && return 0
  [ "$VERSION" = latest ] || return 0
  if [ "$DRY_RUN" = true ]; then
    plan "resolve 'latest' from https://github.com/${STATTER_REPO}/releases/latest"
    return 0
  fi
  final="$(curl --proto '=https' --proto-redir '=https' --tlsv1.2 -sSL -o /dev/null --connect-timeout 15 \
    -w '%{url_effective}' "https://github.com/${STATTER_REPO}/releases/latest" 2>/dev/null || true)"
  case "$final" in
    */releases/tag/v*) VERSION="${final##*/releases/tag/v}" ;;
    *) die "could not find the latest release of ${STATTER_REPO}. Pass --version x.y.z" ;;
  esac
  if ! printf '%s' "$VERSION" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.]+)?$'; then
    die "the latest release tag is not a plain version (got '$VERSION'). Pass --version x.y.z"
  fi
  say "Latest release: $VERSION"
}

asset_url() { printf '%s/v%s/%s' "$STATTER_RELEASE_BASE" "$VERSION" "$1"; }

# Downloads every asset into $WORK_DIR/release and checks it. Nothing leaves that directory here.
stage_release() {
  local asset sums expected actual stage
  make_work_dir
  stage="$WORK_DIR/release"
  mkdir -p "$stage"
  say "Downloading Statter $VERSION from $STATTER_RELEASE_BASE ..."
  for asset in $RELEASE_ASSETS; do
    fetch "$(asset_url "$asset")" "$stage/$asset" || die "could not download $(asset_url "$asset")"
  done

  STAGED_ASSETS="$RELEASE_ASSETS"
  CLI_STAGED=true
  for asset in $CLI_ASSETS; do
    fetch "$(asset_url "$asset")" "$stage/$asset" 2>/dev/null || { CLI_STAGED=false; break; }
  done
  if [ "$CLI_STAGED" = true ]; then
    STAGED_ASSETS="$STAGED_ASSETS $CLI_ASSETS"
  else
    for asset in $CLI_ASSETS; do rm -f "$stage/$asset"; done
    warn "this release has no 'statter' command files; the command is not installed or updated"
  fi

  sums="$stage/SHA256SUMS"
  if fetch "$(asset_url SHA256SUMS)" "$sums" 2>/dev/null; then
    for asset in $STAGED_ASSETS; do
      expected="$(awk -v f="$asset" '$2 == f || $2 == "*" f {print $1; exit}' "$sums")"
      if [ -z "$expected" ]; then warn "$asset is not listed in SHA256SUMS"; continue; fi
      actual="$(sha256_of "$stage/$asset")"
      [ "$expected" = "$actual" ] || die "checksum mismatch for $asset; refusing to install"
    done
    say "Checksums verified."
  else
    warn "SHA256SUMS is not available for this release; the files are verified by TLS only"
  fi

  grep -q '^services:' "$stage/docker-compose.selfhosted.yml" || die "docker-compose.selfhosted.yml looks wrong"
  bash -n "$stage/selfhosted-common.sh" || die "selfhosted-common.sh does not parse"
  bash -n "$stage/selfhosted-init.sh" || die "selfhosted-init.sh does not parse"
  bash -n "$stage/install.sh" || die "install.sh does not parse"
  if [ "$CLI_STAGED" = true ]; then
    for asset in $CLI_ASSETS; do bash -n "$stage/$asset" || die "$asset does not parse"; done
  fi
}

place_release() {
  local stage="$WORK_DIR/release" file
  mkdir -p "$DIR/lib"
  if [ -f "$DIR/docker-compose.yml" ] && ! cmp -s "$stage/docker-compose.selfhosted.yml" "$DIR/docker-compose.yml"; then
    cp -p "$DIR/docker-compose.yml" "$DIR/docker-compose.yml.bak"
    warn "docker-compose.yml changed; the previous one is saved as docker-compose.yml.bak"
  fi
  cp "$stage/docker-compose.selfhosted.yml" "$DIR/docker-compose.yml.new" && mv -f "$DIR/docker-compose.yml.new" "$DIR/docker-compose.yml"
  cp "$stage/Caddyfile.selfhosted" "$DIR/Caddyfile.selfhosted.new" && mv -f "$DIR/Caddyfile.selfhosted.new" "$DIR/Caddyfile.selfhosted"
  cp "$stage/env.selfhosted.example" "$DIR/.env.selfhosted.example"
  cp "$stage/selfhosted-init.sh" "$DIR/selfhosted-init.sh"
  # Through a new file and mv: this very script may be the one being replaced, and bash reads it lazily.
  cp "$stage/install.sh" "$DIR/install.sh.new" && mv -f "$DIR/install.sh.new" "$DIR/install.sh"
  cp "$stage/selfhosted-common.sh" "$DIR/lib/selfhosted-common.sh"
  chmod 755 "$DIR/selfhosted-init.sh" "$DIR/install.sh"
  for file in docker-compose.yml Caddyfile.selfhosted .env.selfhosted.example lib/selfhosted-common.sh; do
    chmod 644 "$DIR/$file"
  done
  if [ "$CLI_STAGED" = true ]; then
    cp "$stage/statter.sh" "$DIR/statter.sh.new" && mv -f "$DIR/statter.sh.new" "$DIR/statter.sh"
    chmod 755 "$DIR/statter.sh"
    for file in $CLI_ASSETS; do
      [ "$file" = statter.sh ] && continue
      cp "$stage/$file" "$DIR/lib/$file"
      chmod 644 "$DIR/lib/$file"
    done
  fi
}

# The command is a symlink to the installed script. Only an existing symlink is replaced.
link_cli() {
  local bin="${STATTER_BIN_DIR:-/usr/local/bin}" target="$DIR/statter.sh" link
  CLI_HINT="$target"
  [ "$CLI_STAGED" = true ] || { [ -f "$target" ] || return 0; }
  link="$bin/statter"
  if [ -d "$bin" ] && [ -w "$bin" ]; then
    if { [ -e "$link" ] || [ -L "$link" ]; } && [ ! -L "$link" ]; then
      warn "$link exists and is not a symlink; left alone. Run Statter's command as $target"
      return 0
    fi
    if ln -sf "$target" "$link"; then
      CLI_HINT="statter"
      say "Linked the 'statter' command: $link -> $target"
    fi
  else
    say "To get the 'statter' command on your PATH:  sudo ln -sf $target $bin/statter   (or run $target directly)"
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

load_lib() {
  if [ "$LOCAL" = true ] || { [ -n "$SCRIPT_DIR" ] && [ -f "$(lib_path)" ]; }; then
    # shellcheck source=lib/selfhosted-common.sh
    . "$(lib_path)"
    LIB_LOADED=true
  elif [ "$DRY_RUN" != true ] && [ -f "$WORK_DIR/release/selfhosted-common.sh" ]; then
    # shellcheck source=lib/selfhosted-common.sh
    . "$WORK_DIR/release/selfhosted-common.sh"
    LIB_LOADED=true
  fi
}

gather_inputs() {
  if [ "$TTY_OK" = true ]; then
    if [ -z "$DOMAIN" ]; then
      ask "Domain for Statter (e.g. statter.example.com; Enter = plain http on localhost, no certificates):"
      DOMAIN="$REPLY_VALUE"
    fi
    if [ -z "$ADMIN_EMAIL" ] && [ "$NO_BOOTSTRAP" != true ]; then
      ask "Email of the first administrator (a password is generated for it; Enter = skip):"
      ADMIN_EMAIL="$REPLY_VALUE"
    fi
  fi

  DOMAIN="$(printf '%s' "$DOMAIN" | tr '[:upper:]' '[:lower:]')"
  [ "$DOMAIN" = localhost ] && DOMAIN=""
  check_port_flag

  if [ "$LIB_LOADED" = true ]; then
    if [ -n "$PORT" ] && ! statter_valid_port "$PORT"; then usage_error "--port must be a number from 1024 to 65534 (HTTPS uses the next port)"; fi
    if [ -n "$DOMAIN" ] && ! statter_valid_domain "$DOMAIN"; then usage_error "--domain must be a bare hostname (no scheme, port or path)"; fi
    if [ -n "$ADMIN_EMAIL" ] && ! statter_valid_email "$ADMIN_EMAIL"; then usage_error "'$ADMIN_EMAIL' is not a valid email address"; fi
  else
    plan "domain and email are validated on a real run"
  fi

  if [ -n "$ADMIN_EMAIL" ]; then return 0; fi
  if [ "$NO_BOOTSTRAP" = true ]; then
    warn "no bootstrap administrator: the FIRST PERSON TO REGISTER becomes the administrator, without email verification"
    return 0
  fi
  if [ -n "$DOMAIN" ]; then
    if [ "$TTY_OK" = true ] && ask_yes_no "No administrator email given. On a public domain whoever registers first becomes the administrator. Continue anyway? [y/N]" n; then
      warn "continuing without a bootstrap administrator: register yourself immediately after the start"
      NO_BOOTSTRAP=true
      return 0
    fi
    problem "a public domain needs --admin-email <you@example.com> (or --no-bootstrap-admin, which lets the first person to register become the administrator)"
  else
    warn "no administrator email: the first person to register at the localhost address becomes the administrator (use --admin-email to avoid that)"
  fi
}

setup_env() {
  local release_prefix="" release_version="" backup
  if [ "$LOCAL" != true ]; then release_prefix="$IMAGE_PREFIX"; release_version="$VERSION"; fi

  if [ -e "$ENV_FILE" ] && [ "$FORCE" != true ]; then
    say "Keeping the existing $ENV_FILE (secrets are not regenerated)."
    if [ -n "$DOMAIN" ] || [ -n "$ADMIN_EMAIL" ] || [ -n "$PORT" ]; then
      warn "--domain / --admin-email / --port are ignored for an existing .env; edit $ENV_FILE instead (statter domain / statter config)"
    fi
    if [ "$DRY_RUN" = true ]; then
      [ -n "$release_version" ] && plan "set STATTER_VERSION=$release_version in the existing .env"
      return 0
    fi
    if [ -n "$release_version" ]; then
      statter_env_set "$ENV_FILE" STATTER_VERSION "$release_version"
      [ -n "$(statter_env_get "$ENV_FILE" STATTER_IMAGE_PREFIX)" ] || statter_env_set "$ENV_FILE" STATTER_IMAGE_PREFIX "$release_prefix"
    fi
    return 0
  fi

  if [ -e "$ENV_FILE" ]; then
    warn "--force: the application secrets will change; data encrypted with the old MONITOR_SECRETS_KEY / INTEGRATION_SECRETS_KEYS (monitor passwords, license) becomes unreadable"
    if [ "$DRY_RUN" != true ]; then
      backup="$ENV_FILE.bak.$(date +%Y%m%d%H%M%S)"
      cp -p "$ENV_FILE" "$backup"
      say "Previous .env saved as $backup"
    fi
  fi

  if [ "$DRY_RUN" = true ]; then
    plan "write $ENV_FILE (mode 600) from the template with freshly generated secrets"
    statter_ports_for "$DOMAIN" "$PORT"
    plan "  HTTP_PORT=$STATTER_HTTP_PORT HTTPS_PORT=$STATTER_HTTPS_PORT PUBLIC_PORT=$STATTER_PUBLIC_PORT"
    plan "  APP_DOMAIN=${DOMAIN:-localhost} STATTER_VERSION=${release_version:-<local build>} image prefix=${release_prefix:-<local>}"
    if [ -n "$ADMIN_EMAIL" ]; then plan "  BOOTSTRAP_ADMIN_EMAIL=$ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD=<generated, shown once>"; fi
    return 0
  fi

  [ -f "$TEMPLATE" ] || die "template not found: $TEMPLATE"
  if [ -n "$ADMIN_EMAIL" ]; then GENERATED_ADMIN_PASSWORD="$(statter_admin_password)"; fi
  statter_render_env "$TEMPLATE" "$ENV_FILE" "$DOMAIN" "$ADMIN_EMAIL" "$GENERATED_ADMIN_PASSWORD" "$release_prefix" "$release_version" "$PORT" \
    || die "could not write $ENV_FILE"
  say "Wrote $ENV_FILE (mode 600). Secrets were generated and are not shown."
  if [ "$STATTER_KEPT_PASSWORDS" = true ]; then say "Kept the existing POSTGRES_PASSWORD and REDIS_PASSWORD (they only apply to a new volume)."; fi
}

not_ready() {
  local ids id state health code service
  ids="$(dc ps -a -q 2>/dev/null || true)"
  for id in $ids; do
    state="$(docker inspect -f '{{.State.Status}}' "$id" 2>/dev/null || echo unknown)"
    health="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$id" 2>/dev/null || true)"
    code="$(docker inspect -f '{{.State.ExitCode}}' "$id" 2>/dev/null || echo 1)"
    service="$(docker inspect -f '{{index .Config.Labels "com.docker.compose.service"}}' "$id" 2>/dev/null || echo "$id")"
    if [ "$state" = exited ] && [ "$code" = 0 ]; then continue; fi # one-shot jobs
    if [ "$state" != running ]; then printf '%s\n' "$service"; continue; fi
    if [ -n "$health" ] && [ "$health" != healthy ]; then printf '%s\n' "$service"; fi
  done
}

wait_ready() {
  local waited=0 pending
  if ! docker_enabled; then say "[skip-docker] waiting for the stack skipped"; return 0; fi
  say "Waiting for the services to become healthy (up to ${WAIT_TIMEOUT}s; the first start runs database migrations) ..."
  while :; do
    pending="$(not_ready | tr '\n' ' ')"
    [ -z "${pending// /}" ] && { say "All services are up."; return 0; }
    if [ "$waited" -ge "$WAIT_TIMEOUT" ]; then
      warn "still not healthy after ${WAIT_TIMEOUT}s: $pending"
      warn "look at the logs: $(dc_hint) logs --tail 100 ${pending%% *}"
      return 1
    fi
    sleep 5
    waited=$((waited + 5))
  done
}

start_stack() {
  if [ "$DRY_RUN" = true ]; then
    if [ "$LOCAL" = true ]; then
      plan "docker compose up -d --build   (compose file: $COMPOSE_FILE)"
    else
      plan "docker compose config -q; docker compose pull; docker compose up -d --no-build   (in $DIR)"
    fi
    plan "wait up to ${WAIT_TIMEOUT}s for every service to be healthy"
    return 0
  fi
  dc config -q || die "the compose file or .env is invalid (see above)"
  if [ "$LOCAL" = true ]; then
    dc up -d --build || die "docker compose up failed; see: $(dc_hint) logs"
  else
    dc pull || die "could not pull the images ${IMAGE_PREFIX}-*:${VERSION}. Are they published (and public)? Check the version and your network."
    dc up -d --no-build || die "docker compose up failed; see: $(dc_hint) logs"
  fi
  wait_ready || WAIT_FAILED=true
}

self_hint() {
  if [ "$LOCAL" = true ]; then printf 'scripts/install.sh --local'
  else printf 'sudo bash %s/install.sh' "$DIR"; fi
}

cli_hint() {
  if [ "$LOCAL" = true ]; then printf 'scripts/statter.sh'
  elif [ -n "$CLI_HINT" ] && [ "$CLI_STAGED" = true ]; then printf '%s' "$CLI_HINT"
  fi
  return 0
}

summary() {
  local url scheme
  if [ "$DRY_RUN" = true ]; then
    plan "then print the dashboard URL, DNS records, mail and backup reminders"
    if [ -n "$ADMIN_EMAIL" ]; then plan "and show the generated administrator password once"; fi
    if [ "$PROBLEMS" -gt 0 ]; then say "Dry run found $PROBLEMS problem(s) that would stop a real run."; fi
    return 0
  fi
  url="$(app_url)"
  scheme="$(env_get APP_SCHEME)"
  say
  if [ "$WAIT_FAILED" = true ]; then say "Statter was started, but not every service is healthy yet."; else say "Statter is running."; fi
  say "  Dashboard:  $url"
  if [ "$scheme" = https ]; then
    say
    say "DNS: point A (or AAAA) records for these names at this server, with ports 80 and 443 open:"
    say "  $(env_get APP_DOMAIN)"
    say "  $(env_get STATUS_DOMAIN)"
    say "Certificates are issued automatically once the names resolve."
  fi
  say
  say "Mail: MAIL_DRIVER=log, so login and invitation codes appear in the API log, not in an inbox."
  if [ -n "$(cli_hint)" ]; then
    say "  Set it up:  $(cli_hint) mail setup     (or edit SMTP_* in $ENV_FILE, then: $(dc_hint) up -d)"
  else
    say "  Set SMTP_* (or Resend) in $ENV_FILE, then: $(dc_hint) up -d"
  fi
  say "  Guide: https://statter.space/docs/self-hosting/email"
  say
  say "Back up $ENV_FILE together with your database dumps. Losing MONITOR_SECRETS_KEY means losing the"
  say "stored license token and every encrypted value (monitor passwords, integration tokens)."
  say
  say "Logs:      $(dc_hint) logs -f api"
  if [ -n "$(cli_hint)" ]; then
    say "Manage:    $(cli_hint) help     (mail, domain, config, license, admin)"
    say "Upgrade:   $(cli_hint) upgrade"
    say "Status:    $(cli_hint) status"
  else
    say "Upgrade:   $(self_hint) upgrade"
    say "Status:    $(self_hint) status"
  fi
  if [ -n "$GENERATED_ADMIN_PASSWORD" ]; then
    statter_print_admin_box "$ADMIN_EMAIL" "$GENERATED_ADMIN_PASSWORD"
    say "(Shown once. If this output is logged or recorded, change the password after signing in.)"
  fi
}

cmd_install() {
  check_platform
  set_paths
  detect_tty
  check_tools
  check_docker
  check_memory
  check_writable
  resolve_version

  if [ "$LOCAL" != true ]; then
    if [ "$DRY_RUN" = true ]; then
      plan "download from $STATTER_RELEASE_BASE/v${VERSION/latest/<latest>}/: $RELEASE_ASSETS SHA256SUMS"
      plan "verify checksums, then place docker-compose.yml, Caddyfile.selfhosted, .env.selfhosted.example, selfhosted-init.sh, install.sh, statter.sh, lib/ in $DIR"
      plan "link the 'statter' command into ${STATTER_BIN_DIR:-/usr/local/bin} when that is writable"
    else
      stage_release
    fi
  else
    say "Using the clone at $REPO_ROOT (images are built locally)."
  fi
  load_lib

  if [ ! -e "$ENV_FILE" ] || [ "$FORCE" = true ]; then
    gather_inputs
    check_ports
  fi

  if [ "$DRY_RUN" != true ]; then
    mkdir -p "$DIR"
    if [ "$LOCAL" != true ]; then place_release; link_cli; fi
  fi
  if [ "$LIB_LOADED" = true ] || [ "$DRY_RUN" != true ]; then setup_env; else
    plan "write $DIR/.env (mode 600) with generated secrets; domain=${DOMAIN:-localhost${PORT:+:$PORT}}${ADMIN_EMAIL:+, admin=$ADMIN_EMAIL (password generated, shown once)}"
  fi
  start_stack
  summary
}

require_installation() {
  check_platform
  set_paths
  [ -f "$ENV_FILE" ] || die "no installation found in $DIR (missing .env). Use --dir <path>."
  [ -f "$COMPOSE_FILE" ] || die "no docker-compose file at $COMPOSE_FILE. Use --dir <path>."
}

cmd_status() {
  require_installation
  say "Directory:  $DIR"
  if [ "$LOCAL" = true ]; then say "Version:    local build"; else say "Version:    $(env_get STATTER_VERSION)"; fi
  say "Dashboard:  $(app_url)"
  dc ps
}

cmd_forget_admin_password() {
  require_installation
  detect_tty
  if [ -n "$SCRIPT_DIR" ] && [ -f "$(lib_path)" ]; then
    # shellcheck source=lib/selfhosted-common.sh
    . "$(lib_path)"
  elif [ -f "$DIR/lib/selfhosted-common.sh" ]; then
    # shellcheck source=lib/selfhosted-common.sh
    . "$DIR/lib/selfhosted-common.sh"
  else
    die "selfhosted-common.sh not found in $DIR/lib"
  fi
  if [ -z "$(env_get BOOTSTRAP_ADMIN_PASSWORD)" ]; then
    say "BOOTSTRAP_ADMIN_PASSWORD is not set in $ENV_FILE; nothing to do."
    return 0
  fi
  if [ "$DRY_RUN" = true ]; then
    plan "remove BOOTSTRAP_ADMIN_PASSWORD from $ENV_FILE (BOOTSTRAP_ADMIN_EMAIL stays) and run: docker compose up -d api"
    return 0
  fi
  if ! ask_yes_no "Have you signed in as the administrator already? The password is only needed until the account exists. [y/N]" n; then
    if [ "$TTY_OK" = true ]; then die "sign in first, then run this again"; fi
    warn "not interactive: assuming the administrator account already exists"
  fi
  statter_env_unset "$ENV_FILE" BOOTSTRAP_ADMIN_PASSWORD
  say "Removed BOOTSTRAP_ADMIN_PASSWORD from $ENV_FILE."
  dc up -d api || die "could not restart the api"
  say "The api was recreated without the password. A one-line warning about BOOTSTRAP_ADMIN_* in its log is expected; remove BOOTSTRAP_ADMIN_EMAIL too if you like."
}

backup_database() {
  local file cid
  [ "$NO_BACKUP" = true ] && { warn "skipping the database backup (--no-backup)"; return 0; }
  docker_enabled || { say "[skip-docker] backup skipped"; return 0; }
  cid="$(dc ps -q database 2>/dev/null || true)"
  if [ -z "$cid" ] || [ "$(docker inspect -f '{{.State.Running}}' "$cid" 2>/dev/null)" != true ]; then
    warn "the database container is not running; no backup was made"
    return 0
  fi
  if ! ask_yes_no "Back up the database to $DIR before upgrading? [Y/n]" y; then
    warn "no backup; make sure you have one"
    return 0
  fi
  file="$DIR/backup-$(date +%Y%m%d-%H%M%S).dump"
  if [ "$DRY_RUN" = true ]; then plan "pg_dump -Fc > $file"; return 0; fi
  if ( umask 077; dc exec -T database sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' >"$file" ); then
    say "Backup written: $file (keep it with .env)"
  else
    rm -f "$file"
    die "the backup failed, so nothing was changed. Fix it, or pass --no-backup to continue without one."
  fi
}

cmd_upgrade() {
  local missing current
  require_installation
  detect_tty
  check_tools
  check_docker
  if [ "$LOCAL" = true ]; then
    backup_database
    if [ "$DRY_RUN" = true ]; then plan "docker compose up -d --build"; return 0; fi
    dc up -d --build || die "docker compose up failed"
    wait_ready || true
    dc ps
    return 0
  fi

  current="$(env_get STATTER_VERSION)"
  resolve_version
  if [ "$DRY_RUN" = true ]; then
    plan "back up the database, download release $VERSION (current: ${current:-unknown}), verify, place the files"
    plan "set STATTER_VERSION, docker compose pull, up -d --no-build, wait, ps"
    return 0
  fi
  stage_release
  load_lib
  backup_database
  place_release
  link_cli
  statter_env_set "$ENV_FILE" STATTER_VERSION "$VERSION"
  [ -n "$(env_get STATTER_IMAGE_PREFIX)" ] || statter_env_set "$ENV_FILE" STATTER_IMAGE_PREFIX "$IMAGE_PREFIX"
  missing="$(statter_missing_keys "$TEMPLATE" "$ENV_FILE" | tr '\n' ' ')"
  if [ -n "${missing// /}" ]; then
    say "New settings in the template that your .env does not have yet (defaults apply): $missing"
  fi
  dc config -q || die "the new compose file or .env is invalid"
  dc pull || die "could not pull the images for $VERSION"
  dc up -d --no-build || die "docker compose up failed; see: $(dc_hint) logs"
  wait_ready || warn "check the logs: $(dc_hint) logs -f api"
  dc ps
  say "Upgraded ${current:-?} -> $VERSION."
}

main() {
  trap cleanup EXIT
  trap 'exit 1' INT TERM HUP
  umask 077

  local src="${BASH_SOURCE[0]:-}"
  if [ -n "$src" ] && [ -f "$src" ]; then
    SCRIPT_DIR="$(cd "$(dirname "$src")" && pwd)"
    if [ -f "$SCRIPT_DIR/../infra/docker/docker-compose.selfhosted.yml" ]; then REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"; fi
  fi

  parse_args "$@"
  case "$CMD" in
    install) cmd_install ;;
    upgrade) cmd_upgrade ;;
    status) cmd_status ;;
    forget-admin-password) cmd_forget_admin_password ;;
  esac
}

main "$@"
