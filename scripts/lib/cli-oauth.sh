#!/usr/bin/env bash
# Source it, do not run it.

help_oauth() {
  cat <<'EOF'
Usage: statter oauth <set|unset|status> [options]

  set <google|github> --client-id <id> [--client-secret-stdin] [--redirect-uri <url>]
        stores the credentials; the client secret comes from the first line of stdin, or is
        asked on a terminal (never an argument)
  unset <google|github>     removes the credentials
  status                    which providers are configured (no secrets) and their callback URLs

Options: --yes, --dry-run, --no-restart, --dir <path>

Register the callback URL printed by the command with the provider.
Example:
  printf '%s\n' "$SECRET" | statter oauth set github --client-id Iv1.abc --client-secret-stdin
EOF
}

oauth_upper() { printf '%s' "$1" | tr '[:lower:]' '[:upper:]'; }

oauth_callback() { # <provider>
  local custom
  custom="$(cli_env_get "$(oauth_upper "$1")_REDIRECT_URI")"
  if [ -n "$custom" ]; then printf '%s' "$custom"; else printf '%s/api/auth/%s/callback' "$(cli_app_url)" "$1"; fi
}

oauth_provider() { # validates $1
  case "$1" in google | github) ;; *) usage_error "provider must be google or github" ;; esac
}

oauth_set() {
  local provider="" client_id="" redirect="" secret_stdin=false secret="" up
  CLI_CONTEXT="statter oauth set"
  POS=()
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
    case "$1" in
      --client-id) cli_need_value "$1" $#; client_id="$2"; shift ;;
      --redirect-uri) cli_need_value "$1" $#; redirect="$2"; shift ;;
      --client-secret-stdin) secret_stdin=true ;;
      --client-secret) usage_error "--client-secret is not accepted: a secret on the command line shows up in the process list. Use --client-secret-stdin" ;;
      -*) usage_error "unknown option: $1" ;;
      *) POS+=("$1") ;;
    esac
    shift
  done
  if [ "$WANT_HELP" = true ]; then help_oauth; exit 0; fi
  [ ${#POS[@]} -eq 1 ] || usage_error "oauth set needs a provider (google or github)"
  provider="${POS[0]}"
  oauth_provider "$provider"
  up="$(oauth_upper "$provider")"
  cli_require_home

  if [ "$secret_stdin" = true ]; then
    cli_read_stdin_line || usage_error "--client-secret-stdin: nothing was read from stdin"
    secret="$STDIN_VALUE"
  fi
  if [ -z "$client_id" ] && cli_tty_ready; then cli_ask "$provider client ID:" ""; client_id="$REPLY_VALUE"; fi
  [ -n "$client_id" ] || usage_error "--client-id is required"
  if [ -z "$secret" ] && cli_tty_ready; then cli_ask_secret "$provider client secret:"; secret="$REPLY_VALUE"; fi
  [ -n "$secret" ] || usage_error "the client secret is required: pipe it in with --client-secret-stdin, or run on a terminal"
  if [ -n "$redirect" ] && ! printf '%s' "$redirect" | grep -Eq '^https?://[^[:space:]]+$'; then
    usage_error "--redirect-uri must be an http(s) URL"
  fi
  local v problem
  for v in "$client_id" "$secret" "$redirect"; do
    problem="$(cli_value_problem "$v")"
    [ -z "$problem" ] || die "an OAuth setting $problem; check the value"
  done

  cfg_reset
  cfg_add_set "${up}_CLIENT_ID" "$client_id"
  cfg_add_set "${up}_CLIENT_SECRET" "$secret"
  [ -z "$redirect" ] || cfg_add_set "${up}_REDIRECT_URI" "$redirect"
  local rc=0
  cfg_commit || rc=$?
  [ "$rc" -eq 2 ] || [ "$rc" -eq 0 ] || exit "$rc"
  say
  say "Register this callback URL with $provider:"
  say "  $(oauth_callback "$provider")"
  return 0
}

oauth_unset() {
  local up
  CLI_CONTEXT="statter oauth unset"
  POS=()
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
    case "$1" in -*) usage_error "unknown option: $1" ;; *) POS+=("$1") ;; esac
    shift
  done
  if [ "$WANT_HELP" = true ]; then help_oauth; exit 0; fi
  [ ${#POS[@]} -eq 1 ] || usage_error "oauth unset needs a provider (google or github)"
  oauth_provider "${POS[0]}"
  up="$(oauth_upper "${POS[0]}")"
  cli_require_home
  cfg_reset
  cfg_add_unset "${up}_CLIENT_ID"
  cfg_add_unset "${up}_CLIENT_SECRET"
  cfg_add_unset "${up}_REDIRECT_URI"
  local rc=0
  cfg_commit || rc=$?
  [ "$rc" -eq 2 ] || [ "$rc" -eq 0 ] || exit "$rc"
  return 0
}

oauth_status() {
  local p up state
  CLI_CONTEXT="statter oauth status"
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
    usage_error "unknown argument: $1"
  done
  if [ "$WANT_HELP" = true ]; then help_oauth; exit 0; fi
  cli_require_home
  for p in google github; do
    up="$(oauth_upper "$p")"
    if [ -n "$(cli_env_get "${up}_CLIENT_ID")" ] && [ -n "$(cli_env_get "${up}_CLIENT_SECRET")" ]; then state=configured; else state="not configured"; fi
    printf '%-7s %-15s callback: %s\n' "$p" "$state" "$(oauth_callback "$p")"
  done
}

cmd_oauth() {
  local sub="${1:-}"
  CLI_CONTEXT="statter oauth"
  case "$sub" in
    set) shift; oauth_set "$@" ;;
    unset) shift; oauth_unset "$@" ;;
    status) shift; oauth_status "$@" ;;
    -h | --help | help) help_oauth ;;
    "") help_oauth >&2; exit 2 ;;
    *)
      cli_take_common "$@"
      if [ "$WANT_HELP" = true ]; then help_oauth; exit 0; fi
      usage_error "unknown oauth command: $sub"
      ;;
  esac
}
