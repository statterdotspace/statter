#!/usr/bin/env bash
# shellcheck disable=SC2034 # the modules share their globals (install-core.sh): shellcheck sees one file
# Source it, do not run it: install.sh loads it (see STATTER_INSTALL_LIBS in selfhosted-common.sh).
# docker compose: build or pull, start, wait until healthy, and say why a start failed.

# Services that have a build: section, in file order (rows of the build screen before BuildKit
# reaches them). Empty when the file cannot be read; the rows then appear as BuildKit names them.
compose_build_services() {
  awk '/^services:/ {s = 1; next} s && /^[^ #]/ {s = 0}
    s && /^  [A-Za-z0-9_.-]+:[[:space:]]*$/ {name = $1; sub(/:$/, "", name)}
    s && /^    build:/ {print name}' "$COMPOSE_FILE" 2>/dev/null | tr '\n' ' ' || true
}

# Whether this compose understands `--progress <json|plain>`; old ones fall back to a spinner.
dc_progress_ok() {
  docker_enabled || return 1
  docker compose --progress "$1" ls -q >/dev/null 2>&1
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

# The services not ready yet, space-separated: from `compose ps --format` when it gives usable
# rows (as the screens read them), else from docker inspect.
pending_services() {
  local rows
  rows="$(tui_ps_rows || true)"
  if [ -n "$rows" ]; then
    printf '%s\n' "$rows" | while IFS='|' read -r n s h c; do tui_ps_ready "$s" "$h" "$c" || printf '%s ' "$n"; done
  else
    not_ready | tr '\n' ' '
  fi
}

wait_ready() {
  local waited=0 pending
  if ! docker_enabled; then say "[skip-docker] waiting for the stack skipped"; return 0; fi
  say "Waiting for the services to become healthy (up to ${WAIT_TIMEOUT}s; the first start runs database migrations) ..."
  while :; do
    pending="$(pending_services)"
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

# The images --local builds, as compose names them (prefix and version from .env, if any).
local_images() {
  local prefix version s out=""
  prefix="$(env_get STATTER_IMAGE_PREFIX)"
  version="$(env_get STATTER_VERSION)"
  for s in $(compose_build_services); do out="$out ${prefix:-statter}-$s:${version:-local}"; done
  printf '%s' "${out# }"
}

# --local builds only when an image is missing or --rebuild asks for it. The source is not compared
# with the images, so after a change in the code pass --rebuild.
PREBUILT_SINCE=""
decide_build() {
  local images first since
  BUILD_IMAGES=true
  if [ "$LOCAL" != true ]; then BUILD_IMAGES=false; return 0; fi
  [ "$REBUILD" != true ] || return 0
  docker_enabled || return 0
  images="$(local_images)"
  [ -n "$images" ] || return 0
  # shellcheck disable=SC2086
  docker image inspect $images >/dev/null 2>&1 || return 0
  BUILD_IMAGES=false
  first="${images%% *}"
  since="$(docker image ls --format '{{.CreatedSince}}' "$first" 2>/dev/null | head -n 1 || true)"
  PREBUILT_SINCE="${since:-earlier}"
  say "Using prebuilt images (${first%%:*}...:${first##*:} for $(compose_build_services | sed 's/ *$//' | tr ' ' ','), built ${PREBUILT_SINCE}). Use --rebuild to build again."
}

# Masks the secrets of .env in stdin (for log lines shown on the screen): whole values, and the
# password of a connection URL as written and decoded.
redact_secrets() {
  local k v vals=""
  for k in POSTGRES_PASSWORD REDIS_PASSWORD JWT_SECRET INTERNAL_API_KEY MONITOR_SECRETS_KEY INTEGRATION_SECRETS_KEYS BOOTSTRAP_ADMIN_PASSWORD AWS_SECRET_ACCESS_KEY DATABASE_URL REDIS_URL; do
    v="$(env_get "$k")"
    if [ -n "$v" ]; then vals="$vals$v"$'\n'; fi
    case "$k" in
      DATABASE_URL | REDIS_URL)
        v="$(url_password "$v")"
        if [ -n "$v" ]; then vals="$vals$v"$'\n'"$(statter_url_decode "$v")"$'\n'; fi
        ;;
    esac
  done
  STATTER_REDACT="$vals" awk 'BEGIN { n = split(ENVIRON["STATTER_REDACT"], s, "\n") }
    { for (i = 1; i <= n; i++) if (length(s[i]) >= 6) while ((p = index($0, s[i])) > 0) $0 = substr($0, 1, p - 1) "***" substr($0, p + length(s[i])); print }'
}

# The service whose container failed: unhealthy first, then exited with an error, then restarting;
# else the one compose named in "container <name> is unhealthy".
failed_service() {
  local rows svc name
  rows="$(tui_ps_rows || true)"
  svc="$(printf '%s\n' "$rows" | awk -F'|' '$3 == "unhealthy" { print $1; exit }')"
  if [ -z "$svc" ]; then svc="$(printf '%s\n' "$rows" | awk -F'|' '$2 == "exited" && $4 != "0" { print $1; exit }')"; fi
  if [ -z "$svc" ]; then svc="$(printf '%s\n' "$rows" | awk -F'|' '$2 == "restarting" || $2 == "dead" { print $1; exit }')"; fi
  if [ -z "$svc" ]; then
    name="$(printf '%s\n' "$STEP_LOG_TAIL" | sed -n 's/.*container \([A-Za-z0-9_.-]*\) is unhealthy.*/\1/p' | tail -n 1)"
    if [ -n "$name" ]; then svc="$(docker inspect -f '{{index .Config.Labels "com.docker.compose.service"}}' "$name" 2>/dev/null || true)"; fi
  fi
  printf '%s' "$svc"
}

# `up` failed: the failing service's own last log lines say why (a wrong database password, a
# missing variable, ...); compose's own output only says "is unhealthy". Secrets are masked.
STEP_LOG_TAIL=""
# shellcheck disable=SC2120 # configure and upgrade pass the hint
up_failed() { # [what to add to the error]
  local svc="" extra="${1:+. $1}"
  if docker_enabled; then svc="$(failed_service)"; fi
  if [ -n "$svc" ]; then
    TUI_CAUSE="$(dc logs --no-color --tail=15 "$svc" 2>&1 | redact_secrets | tui_humanize | grep -v '^[[:space:]]*$' || true)"
    TUI_CAUSE_TITLE="Last lines of: docker compose logs $svc"
    if [ -n "$TUI_CAUSE" ]; then
      printf '%s:\n' "$TUI_CAUSE_TITLE" >&2
      printf '%s\n' "$TUI_CAUSE" | sed 's/^/  /' >&2
    fi
    die "the $svc service did not start; its last log lines say why. More: $(tui_dc_short) logs $svc$extra"
  fi
  die "docker compose up failed; see: $(dc_hint) logs$extra"
}

# A TCP connect to each external service from a throwaway container of the api image, so the
# address is resolved as the api will resolve it (host.docker.internal included). Only the host
# and port are passed; a failure warns and the install goes on (a firewall may still open up).
check_external_services() {
  local url schemes image prefix version
  docker_enabled || return 0
  prefix="$(env_get STATTER_IMAGE_PREFIX)"; version="$(env_get STATTER_VERSION)"
  image="${prefix:-statter}-api:${version:-local}"
  for url in "$(env_get DATABASE_URL)" "$(env_get REDIS_URL)"; do
    [ -n "$url" ] || continue
    case "$url" in postgres*) schemes="postgres postgresql" ;; *) schemes="redis rediss" ;; esac
    url_parse "$url" "$schemes" || continue
    case "$URL_SCHEME" in postgres*) URL_PORT="${URL_PORT:-5432}" ;; *) URL_PORT="${URL_PORT:-6379}" ;; esac
    URL_HOST="${URL_HOST#[}"; URL_HOST="${URL_HOST%]}"
    if docker run --rm --add-host host.docker.internal:host-gateway --entrypoint node "$image" -e \
      'const s=require("net").connect({host:process.argv[1],port:+process.argv[2],timeout:5000});s.on("connect",()=>process.exit(0));s.on("timeout",()=>process.exit(1));s.on("error",()=>process.exit(1))' \
      "$URL_HOST" "$URL_PORT" >/dev/null 2>&1; then
      say "Reached $URL_HOST:$URL_PORT from a container."
    else
      warn "could not open a connection to $URL_HOST:$URL_PORT from a container within 5s. Check the address, the firewall / security group and that the server listens on that interface. The install goes on; the api log says more."
    fi
  done
}

# The architecture as image platforms name it.
image_arch() {
  case "$(uname -m)" in
    x86_64 | amd64) printf amd64 ;;
    aarch64 | arm64) printf arm64 ;;
    armv7l | armv7*) printf arm/v7 ;;
    *) uname -m ;;
  esac
}

# Before a release pull: when the registry shows the api image's platform list and this machine's
# architecture is not in it, say so instead of a pull error. Anything unreadable (no network, no
# auth, an old docker without `manifest`) says nothing: the pull then speaks for itself.
check_image_arch() {
  local arch out image prefix found
  docker_enabled || return 0
  arch="$(image_arch)"
  prefix="$(env_get STATTER_IMAGE_PREFIX)"
  image="${prefix:-$IMAGE_PREFIX}-api:$VERSION"
  if have timeout; then out="$(timeout 20 docker manifest inspect "$image" 2>/dev/null)" || return 0
  else out="$(docker manifest inspect "$image" 2>/dev/null)" || return 0; fi
  case "$out" in *'"manifests"'*) ;; *) return 0 ;; esac
  printf '%s\n' "$out" | grep -Eq "\"architecture\": *\"${arch%%/*}\"" && return 0
  found="$(printf '%s\n' "$out" | sed -n 's/.*"architecture": *"\([^"]*\)".*/\1/p' | grep -vx unknown | sort -u | tr '\n' ' ' | sed 's/ *$//')"
  die "the release $VERSION publishes no images for linux/$arch (only: ${found:-none}), so this server cannot run it. Use a ${found%% *} server, or a release that has linux/$arch images"
}

# What a failed release pull says.
pull_failed() {
  printf "could not pull the images %s-*:%s. Are they published (and public)? Check the version and your network, and that the release publishes images for linux/%s (this server's architecture)." \
    "$IMAGE_PREFIX" "$VERSION" "$(image_arch)"
}

start_stack() {
  if [ "$DRY_RUN" = true ]; then
    if [ "$LOCAL" = true ]; then
      decide_build
      if [ "$BUILD_IMAGES" = true ]; then plan "docker compose build   (compose file: $COMPOSE_FILE)"; fi
      plan "docker compose up -d --no-build"
    else
      plan "docker compose config -q; docker compose pull; docker compose up -d --no-build   (in $DIR)"
    fi
    plan "wait up to ${WAIT_TIMEOUT}s for every service to be healthy"
    return 0
  fi
  if [ "$TUI_CAPTURE" = true ]; then start_stack_screens; return 0; fi
  dc config -q || die "the compose file or .env is invalid (see above)"
  if [ "$LOCAL" = true ]; then
    decide_build
    if [ "$BUILD_IMAGES" = true ]; then dc build || die "building the images failed (see above)"; fi
    check_external_services
    dc up -d --no-build || up_failed
  else
    check_image_arch
    dc pull || die "$(pull_failed)"
    check_external_services
    dc up -d --no-build || up_failed
  fi
  wait_ready || WAIT_FAILED=true
}

# The build step on the screens: a line per service when compose gives plain progress.
tui_build_images() {
  TUI_BUILD_SERVICES="$(compose_build_services)"
  if dc_progress_ok plain; then
    tui_job "Building images" "Images built" build dc --progress plain build
  else
    tui_job "Building images" "Images built" plain dc build
  fi
}

# start_stack on the install screen: the same commands, with progress asked of compose (JSON for
# pull, plain for the build) when it supports that, and parsed for the rows. Building and starting
# are separate steps, so a failed start is not reported as a failed build.
start_stack_screens() {
  TUI_STEP="Checking the compose file"
  dc config -q || die "the compose file or .env is invalid (see above)"
  if [ "$LOCAL" = true ]; then
    decide_build
    if [ "$BUILD_IMAGES" = true ]; then
      tui_build_images || die "building the images failed; see the log"
    else
      tui_step_done "Using prebuilt images, built $PREBUILT_SINCE (--rebuild)" ""
    fi
    tui_external_check
    tui_job "Starting services" "Services started" up dc up -d --no-build || up_failed
  else
    tui_pull_images
    tui_external_check
    tui_job "Starting services" "Services started" up dc up -d --no-build || up_failed
  fi
  tui_wait_ready || WAIT_FAILED=true
}

# The release pull on the screens (install and upgrade): a bar per image when compose gives JSON.
tui_pull_images() {
  TUI_STEP="Checking the image platforms"
  check_image_arch
  if dc_progress_ok json; then
    tui_job "Pulling images" "Images pulled" pull dc --progress json pull || die "$(pull_failed)"
  else
    tui_job "Pulling images" "Images pulled" plain dc pull || die "$(pull_failed)"
  fi
}

tui_external_check() {
  [ -n "$(env_get DATABASE_URL)$(env_get REDIS_URL)" ] || return 0
  tui_fg "Reaching the external database / redis" "External services checked" check_external_services
}
