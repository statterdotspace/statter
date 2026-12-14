#!/usr/bin/env bash
# Source it, do not run it.
# The key reaches the API only through stdin (the key is a credential).

help_license() {
  cat <<'EOF'
Usage: statter license <status|activate|deactivate> [options]

  status        edition, state and expiry of the installed license
  activate      activate a license; the key is read from the first line of stdin, or asked
                on a terminal with hidden input. It is never accepted as an argument
  deactivate    remove the license; the instance returns to Community

Options: --yes (deactivate without asking), --dry-run, --dir <path>

Examples:
  statter license status
  printf '%s\n' "$KEY" | statter license activate
EOF
}

license_fail() { # <rc> <what>
  case "$1" in
    3) printf 'ERROR: %s: not possible with the current configuration (is MONITOR_SECRETS_KEY set?)\n' "$2" >&2 ;;
    *) printf 'ERROR: %s %s\n' "$2" "$(cli_api_explain "$1")" >&2 ;;
  esac
  if [ "$1" -eq 1 ] || [ "$1" -eq 2 ] || [ "$1" -eq 3 ] || [ "$1" -eq 4 ]; then exit "$1"; fi
  exit 1
}

cmd_license() {
  local sub="" key rc=0
  CLI_CONTEXT="statter license"
  POS=()
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
    case "$1" in
      --key | --license-key) usage_error "$1 is not accepted: the key would show up in the process list. Pipe it into 'statter license activate'" ;;
      -*) usage_error "unknown option: $1" ;;
      *) if [ -z "$sub" ]; then sub="$1"; else POS+=("$1"); fi ;;
    esac
    shift
  done
  if [ "$WANT_HELP" = true ]; then help_license; exit 0; fi
  [ -n "$sub" ] || usage_error "license needs status, activate or deactivate"
  case "$sub" in status | activate | deactivate) ;; *) usage_error "unknown license command: $sub" ;; esac
  [ ${#POS[@]} -eq 0 ] || usage_error "license $sub takes no arguments"
  cli_require_home

  case "$sub" in
    status)
      cli_need_docker
      api_cli license-status </dev/null || license_fail $? "license status"
      ;;
    activate)
      key=""
      if [ ! -t 0 ]; then
        if cli_read_stdin_line; then key="$STDIN_VALUE"; fi
      fi
      if [ -z "$key" ] && cli_tty_ready; then cli_ask_secret "License key:"; key="$REPLY_VALUE"; fi
      [ -n "$key" ] || usage_error "no license key: pipe it in (printf '%s\\n' \"\$KEY\" | statter license activate) or run on a terminal"
      case "$key" in *[[:space:]]*) usage_error "the license key must not contain whitespace" ;; esac
      if [ "$DRY_RUN" = true ]; then plan "would activate the license (key read, ${#key} characters; sent to the API on stdin)"; return 0; fi
      cli_need_docker
      printf '%s\n' "$key" | api_cli activate-license --key-stdin || license_fail $? "license activation"
      ;;
    deactivate)
      if [ "$DRY_RUN" = true ]; then plan "would deactivate the license and fall back to Community"; return 0; fi
      cli_confirm "Deactivate the license? Enterprise features stop working; data is kept." || die "not deactivated (re-run with --yes to confirm)"
      cli_need_docker
      api_cli deactivate-license </dev/null || license_fail $? "license deactivation"
      ;;
  esac
  return "$rc"
}
