#!/usr/bin/env bash
# Source it, do not run it. Secrets reach the API CLI through stdin only, never through arguments.

# Path inside the API image (WORKDIR /app).
API_CLI_JS="apps/api/dist/cli.js"

cli_dc() {
  docker compose --project-directory "$PROJECT_DIR" --env-file "$ENV_FILE" -f "$COMPOSE_FILE" "$@"
}

cli_dc_hint() {
  if [ "$MODE" = clone ]; then
    printf 'docker compose --project-directory %s --env-file %s -f %s' "$PROJECT_DIR" "$ENV_FILE" "$COMPOSE_FILE"
  else
    printf 'cd %s && docker compose' "$HOME_DIR"
  fi
}

cli_docker_ok() {
  command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1
}

# Stdin is forwarded, so callers pipe secrets in.
api_cli() {
  local cid
  cid="$(cli_dc ps -q api 2>/dev/null | head -n 1)"
  if [ -n "$cid" ]; then
    cli_dc exec -T api node "$API_CLI_JS" "$@"
  else
    cli_dc run --rm -T api node "$API_CLI_JS" "$@"
  fi
}

# A running container still has its old environment, so a candidate .env is only checked by a
# fresh one-off container (no dependencies: validation does not touch the database).
api_cli_validate() {
  cli_dc run --rm -T --no-deps api node "$API_CLI_JS" validate-env </dev/null
}

cli_wait_healthy() { # <service>
  local timeout="${STATTER_WAIT_TIMEOUT:-120}" waited=0 cid st
  while :; do
    cid="$(cli_dc ps -q "$1" 2>/dev/null | head -n 1)"
    if [ -n "$cid" ]; then
      st="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$cid" 2>/dev/null || true)"
      case "$st" in healthy | running) return 0 ;; esac
    fi
    [ "$waited" -ge "$timeout" ] && return 1
    sleep 2
    waited=$((waited + 2))
  done
}

# 1 is the caller's own message.
cli_api_explain() {
  case "$1" in
    2) printf 'the API CLI rejected the arguments' ;;
    3) printf 'not possible with the current configuration' ;;
    4) printf 'not found' ;;
    *) printf 'failed (exit %s)' "$1" ;;
  esac
}

cli_need_docker() {
  cli_docker_ok || die "this needs Docker with the compose plugin, and it is not available here"
}
