#!/usr/bin/env bash
# Source it, do not run it. start, stop, restart and logs of the compose services.
# Written for bash 3.2+ (macOS) and does not rely on the caller's `set -e`.

OPS_SERVICES=()

help_ops() { # <command>
  case "$1" in
    start)
      say "Usage: statter start [service…] [--dry-run] [--dir <path>]"
      say "Starts the services (all of them without a name) from the images already there (no build,"
      say "no pull) and waits until they are healthy (STATTER_WAIT_TIMEOUT seconds, default 300)."
      ;;
    stop)
      say "Usage: statter stop [service…] [--dry-run] [--dir <path>]"
      say "Stops the containers. Containers, networks and data volumes stay; 'statter start' resumes."
      ;;
    restart)
      say "Usage: statter restart [service…] [--dry-run] [--dir <path>]"
      say "Recreates the containers, so a changed .env applies, and waits until they are healthy."
      say "Named services are recreated alone (--no-deps); without a name the whole stack is."
      ;;
    logs)
      say "Usage: statter logs [service…] [-f|--follow] [--tail N|all] [--since <time>] [--dir <path>]"
      say "Shows the last 100 lines (--tail) of the named services. Without a name it asks on a terminal"
      say "(Enter = every service) and shows every service otherwise. --since takes 10m, 2h or a date."
      say "The output is what the services log; .env is never printed."
      ;;
  esac
  say "Services are the ones of docker compose config --services (COMPOSE_PROFILES of .env applies)."
}

# The services of the compose project, profiles of .env included, into OPS_SERVICES.
ops_load_services() {
  local out line
  out="$(dc config --services 2>/dev/null)" || die "docker compose could not read the compose file and .env (run: $(cli_dc_hint) config -q)"
  OPS_SERVICES=()
  while IFS= read -r line; do [ -n "$line" ] && OPS_SERVICES+=("$line"); done <<EOF
$out
EOF
  [ ${#OPS_SERVICES[@]} -gt 0 ] || die "docker compose lists no services for $COMPOSE_FILE"
}

ops_check_services() { # <service…>
  local s k ok
  for s in "$@"; do
    ok=false
    for k in "${OPS_SERVICES[@]}"; do [ "$k" = "$s" ] && ok=true; done
    [ "$ok" = true ] || usage_error "unknown service: $s (services: ${OPS_SERVICES[*]})"
  done
}

ops_wait() { # <services>
  local timeout="${STATTER_WAIT_TIMEOUT:-300}" waited=0 pending s
  say "Waiting for the services to become healthy (up to ${timeout}s; the api runs database migrations when it starts) ..."
  while :; do
    pending=""
    for s in $1; do cli_service_ready "$s" || pending="$pending $s"; done
    if [ -z "$pending" ]; then say "All services are up."; return 0; fi
    if [ "$waited" -ge "$timeout" ]; then
      warn "still not healthy after ${timeout}s:$pending"
      pending="${pending# }"
      warn "look at the logs: statter logs ${pending%% *} --tail 100"
      return 1
    fi
    sleep 2
    waited=$((waited + 2))
  done
}

ops_parse() { # <command> <args…>: POS gets the services
  local cmd="$1"
  shift
  CLI_CONTEXT="statter $cmd"
  POS=()
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
    case "$1" in
      -*) usage_error "unknown option: $1" ;;
      *) POS+=("$1") ;;
    esac
    shift
  done
  if [ "$WANT_HELP" = true ]; then help_ops "$cmd"; exit 0; fi
  cli_require_home
}

cmd_ops() { # start|stop|restart <args…>
  local cmd="$1" svcs all
  shift
  ops_parse "$cmd" "$@"
  cli_need_docker
  ops_load_services
  [ ${#POS[@]} -eq 0 ] || ops_check_services "${POS[@]}"
  svcs="${POS[*]:-}"
  all="${OPS_SERVICES[*]}"
  case "$cmd" in
    start)
      if [ "$DRY_RUN" = true ]; then plan "$(cli_dc_hint) up -d --no-build $svcs; wait until healthy"; return 0; fi
      say "Starting: ${svcs:-$all}"
      # shellcheck disable=SC2086
      dc up -d --no-build $svcs || die "'up -d' failed; see: statter logs ${POS[0]:-api} --tail 100"
      ops_wait "${svcs:-$all}" || exit 1
      ;;
    stop)
      if [ "$DRY_RUN" = true ]; then plan "$(cli_dc_hint) stop $svcs   (containers, networks and volumes stay)"; return 0; fi
      say "Stopping: ${svcs:-$all}"
      # shellcheck disable=SC2086
      dc stop $svcs || die "'stop' failed"
      say "Stopped. Containers and data volumes are kept; start again with: statter start${svcs:+ $svcs}"
      ;;
    restart)
      if [ -n "$svcs" ]; then set -- --no-deps $svcs; else set --; fi
      if [ "$DRY_RUN" = true ]; then plan "$(cli_dc_hint) up -d --no-build --force-recreate $*; wait until healthy"; return 0; fi
      say "Restarting: ${svcs:-$all}"
      dc up -d --no-build --force-recreate "$@" || die "'up -d --force-recreate' failed; see: statter logs ${POS[0]:-api} --tail 100"
      ops_wait "${svcs:-$all}" || exit 1
      ;;
  esac
  return 0
}

cmd_logs() {
  local follow=false tail=100 since="" args=()
  CLI_CONTEXT="statter logs"
  POS=()
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
    case "$1" in
      -f | --follow) follow=true ;;
      --tail | -n) cli_need_value "$1" $#; tail="$2"; shift ;;
      --since) cli_need_value "$1" $#; since="$2"; shift ;;
      -*) usage_error "unknown option: $1" ;;
      *) POS+=("$1") ;;
    esac
    shift
  done
  if [ "$WANT_HELP" = true ]; then help_ops logs; exit 0; fi
  printf '%s' "$tail" | grep -Eq '^([0-9]+|all)$' || usage_error "--tail takes a number or all"
  if [ -n "$since" ] && ! printf '%s' "$since" | grep -Eq '^[0-9A-Za-z:.+-]+$'; then usage_error "--since takes 10m, 2h or a date like 2026-01-31T10:00:00"; fi
  cli_require_home
  cli_need_docker
  ops_load_services
  if [ ${#POS[@]} -eq 0 ] && tty_open; then
    say "Services: ${OPS_SERVICES[*]}" >&2
    ask "Service to show (Enter = all):"
    [ -z "$REPLY_VALUE" ] || POS=("$REPLY_VALUE")
  fi
  [ ${#POS[@]} -eq 0 ] || ops_check_services "${POS[@]}"
  args=(logs --tail "$tail")
  [ -z "$since" ] || args+=(--since "$since")
  [ "$follow" != true ] || args+=(--follow)
  if [ "$DRY_RUN" = true ]; then plan "$(cli_dc_hint) ${args[*]} ${POS[*]:-}"; return 0; fi
  dc "${args[@]}" ${POS[@]+"${POS[@]}"}
}
