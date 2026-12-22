#!/usr/bin/env bash
# Source it, do not run it.

help_domain() {
  cat <<'EOF'
Usage: statter domain set <host> [options]

Points the instance at a hostname: sets APP_SCHEME, APP_DOMAIN and STATUS_DOMAIN together, then
restarts caddy, api, web and status.

Options:
  --http                 plain HTTP, no certificates (default: https with automatic certificates)
  --status-domain <h>    default status.<host>
  --public-port <n|none> port browsers use when HTTP_PORT/HTTPS_PORT are not 80/443 (sets PUBLIC_PORT)
                         Without it, moving a quick start (http://localhost:7828) to an https domain
                         resets HTTP_PORT/HTTPS_PORT to 80/443 and clears PUBLIC_PORT: certificates
                         are issued over those ports.
  --check-dns            check that the names resolve (local resolver only)
  --yes, --dry-run, --no-restart, --dir <path>

Prints the DNS records to create. Example:
  statter domain set statter.example.com --check-dns
EOF
}

# 0 resolves, 1 does not, 2 no tool to ask.
domain_resolves() {
  # getent exits 2 for an unknown name, which is an answer, not a missing tool.
  if command -v getent >/dev/null 2>&1; then getent hosts "$1" >/dev/null 2>&1 && return 0; return 1; fi
  if command -v dig >/dev/null 2>&1; then [ -n "$(dig +short "$1" 2>/dev/null)" ] && return 0; return 1; fi
  if command -v host >/dev/null 2>&1; then host "$1" >/dev/null 2>&1 && return 0; return 1; fi
  return 2
}

domain_set() {
  local host="" status_d="" scheme=https check=false public_port="" port_given=false
  local name rc http_port https_port cur_http cur_https cur_public reset_ports=false url_port
  CLI_CONTEXT="statter domain set"
  POS=()
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
    case "$1" in
      --http) scheme=http ;;
      --check-dns) check=true ;;
      --status-domain) cli_need_value "$1" $#; status_d="$2"; shift ;;
      --public-port) cli_need_value "$1" $#; public_port="$2"; port_given=true; shift ;;
      -*) usage_error "unknown option: $1" ;;
      *) POS+=("$1") ;;
    esac
    shift
  done
  if [ "$WANT_HELP" = true ]; then help_domain; exit 0; fi
  [ ${#POS[@]} -eq 1 ] || usage_error "domain set needs exactly one host"
  cli_require_home

  host="$(cli_lower "${POS[0]}")"
  status_d="$(cli_lower "${status_d:-status.$host}")"
  for name in "$host" "$status_d"; do
    statter_valid_domain "$name" || usage_error "'$name' is not a bare hostname (no scheme, port or path)"
  done
  [ "$host" = localhost ] && scheme=http
  if [ "$port_given" = true ]; then
    [ "$public_port" = none ] && public_port=""
    if [ -n "$public_port" ]; then mail_valid_port "$public_port" || usage_error "'$public_port' is not a valid port"; fi
  else
    public_port="$(cli_env_get PUBLIC_PORT)"
  fi

  cur_http="$(cli_env_get HTTP_PORT)"; cur_https="$(cli_env_get HTTPS_PORT)"; cur_public="$(cli_env_get PUBLIC_PORT)"
  # Only the quick-start layout (PUBLIC_PORT = HTTP_PORT, HTTPS_PORT = HTTP_PORT + 1) is reset: ports
  # an operator chose behind their own proxy stay.
  if [ "$scheme" = https ] && [ "$port_given" != true ] && printf '%s' "$cur_http" | grep -Eq '^[0-9]+$' \
    && [ "$cur_public" = "$cur_http" ] && [ "$cur_https" = "$((cur_http + 1))" ]; then
    reset_ports=true
  fi

  cfg_reset
  cfg_add_set APP_SCHEME "$scheme"
  cfg_add_set APP_DOMAIN "$host"
  cfg_add_set STATUS_DOMAIN "$status_d"
  [ "$port_given" != true ] || cfg_add_set PUBLIC_PORT "$public_port"
  if [ "$reset_ports" = true ]; then
    cfg_add_set HTTP_PORT 80
    cfg_add_set HTTPS_PORT 443
    cfg_add_set PUBLIC_PORT ""
  fi

  rc=0
  cfg_commit || rc=$?
  [ "$rc" -eq 2 ] || [ "$rc" -eq 0 ] || exit "$rc"

  if [ "$reset_ports" = true ]; then
    http_port=80; https_port=443; url_port=""
  else
    http_port="${cur_http:-80}"; https_port="${cur_https:-443}"
    if [ "$port_given" = true ]; then url_port="$public_port"; else url_port="$cur_public"; fi
  fi
  say
  say "Dashboard: $scheme://$host${url_port:+:$url_port}"
  say
  say "Create these DNS records (A, or AAAA for IPv6) pointing at this server's public IP address:"
  for name in "$host" "$status_d"; do say "  $name"; done
  if [ "$scheme" = https ]; then
    say "Ports $http_port and $https_port must be reachable from the internet; Caddy requests the certificates once the names resolve."
  else
    say "Plain HTTP: no certificates. Ports $http_port and $https_port must be reachable, and browsers must resolve the names."
  fi
  if [ "$MODE" = clone ]; then
    say "web and status inline the public URL at build time; rebuild them to update it:  $(cli_dc_hint) up -d --build web status"
  fi

  if [ "$check" = true ]; then
    say
    say "DNS check (local resolver):"
    for name in "$host" "$status_d"; do
      rc=0
      domain_resolves "$name" || rc=$?
      case "$rc" in
        0) say "  ok       $name" ;;
        1) say "  missing  $name" ;;
        *) say "  skipped  $name (no getent, dig or host on this machine)" ;;
      esac
    done
  fi
  return 0
}

cmd_domain() {
  local sub="${1:-}"
  CLI_CONTEXT="statter domain"
  case "$sub" in
    set) shift; domain_set "$@" ;;
    -h | --help | help) help_domain ;;
    "") help_domain >&2; exit 2 ;;
    *)
      cli_take_common "$@"
      if [ "$WANT_HELP" = true ]; then help_domain; exit 0; fi
      usage_error "unknown domain command: $sub"
      ;;
  esac
}
