#!/usr/bin/env bash
# Secrets (passwords, API keys, license keys) are read from stdin or a hidden prompt and are never
# accepted as arguments or printed. Exit codes: 0 ok, 1 failed, 2 usage error.
set -u
umask 077

# The installed `statter` is a symlink; bash 3.2 (macOS) has no `readlink -f`.
resolve_self() {
  local src="${BASH_SOURCE[0]}" dir link
  while [ -h "$src" ]; do
    dir="$(cd -P "$(dirname "$src")" && pwd)"
    link="$(readlink "$src")"
    case "$link" in /*) src="$link" ;; *) src="$dir/$link" ;; esac
  done
  SCRIPT_DIR="$(cd -P "$(dirname "$src")" && pwd)"
}
resolve_self

for module in selfhosted-common cli-core cli-api cli-config cli-mail cli-domain cli-storage cli-oauth cli-license cli-admin; do
  if [ ! -f "$SCRIPT_DIR/lib/$module.sh" ]; then
    printf 'ERROR: %s/lib/%s.sh is missing; run "install.sh upgrade" to restore it.\n' "$SCRIPT_DIR" "$module" >&2
    exit 1
  fi
  # shellcheck disable=SC1090
  . "$SCRIPT_DIR/lib/$module.sh"
done

cli_help() {
  cat <<'EOF'
statter: manage a self-hosted Statter instance

Usage: statter <command> [options]

Setup and operation
  install                 install Statter (see install.sh --help)
  upgrade                 upgrade to the latest release (--version x.y.z for a specific one)
  status                  show services, version and address
  forget-admin-password   remove BOOTSTRAP_ADMIN_PASSWORD from .env after the first sign-in

Configuration
  config list|get|set|unset   read and change any .env setting safely
  mail setup|status|test      outgoing mail (SMTP or Resend), with a test message
  domain set <host>           public hostname, HTTPS and the DNS records to create
  storage set|status|unset    optional S3-compatible bucket for file uploads
  oauth set|unset|status      Google and GitHub sign-in
  license status|activate|deactivate
  admin list|reset-password <email>

  help [command]          this text, or the help of one command
  version                 installed version

Every command accepts --dir <path>, --yes, --dry-run, --no-restart and --help.
The installation is found through --dir, STATTER_HOME, the script's directory, /opt/statter, ~/statter.

Examples
  statter mail setup
  statter domain set statter.example.com --check-dns
  printf '%s\n' "$SECRET" | statter storage set --bucket my-bucket --access-key-id AKIA... --secret-key-stdin
  statter config set REGISTRATION_OPEN true
  printf '%s\n' "$KEY" | statter license activate
  statter upgrade
EOF
}

help_delegated() { # <command>
  case "$1" in
    install) say "Usage: statter install [--domain <host>] [--admin-email <email>] [--version <x.y.z>] [--dir <path>] [--yes] [--dry-run]" ;;
    upgrade) say "Usage: statter upgrade [--version <x.y.z|latest>] [--no-backup] [--dry-run] [--dir <path>]" ;;
    status) say "Usage: statter status [--dir <path>]" ;;
    forget-admin-password) say "Usage: statter forget-admin-password [--dry-run] [--dir <path>]" ;;
  esac
  say "Runs install.sh $1 from the installation; 'install.sh --help' lists every option."
}

# install.sh keeps its own behaviour; this only finds the right copy and hands over.
cmd_delegate() {
  local cmd="$1" installer="" a prev="" extra=()
  shift
  CLI_CONTEXT="statter $cmd"
  for a in "$@"; do
    case "$a" in -h | --help) help_delegated "$cmd"; exit 0 ;; esac
    [ "$prev" = --dir ] && DIR_ARG="$a"
    prev="$a"
  done

  if cli_find_home; then
    if [ "$MODE" = clone ]; then
      installer="$HOME_DIR/scripts/install.sh"
      [ -f "$installer" ] || installer="$SCRIPT_DIR/install.sh"
      extra+=(--local)
    else
      installer="$HOME_DIR/install.sh"
      [ -f "$installer" ] || installer="$SCRIPT_DIR/install.sh"
    fi
    [ -n "$DIR_ARG" ] || extra+=(--dir "$HOME_DIR")
  elif [ "$cmd" = install ]; then
    installer="$SCRIPT_DIR/install.sh"
    if [ -z "$DIR_ARG" ] && [ -n "${STATTER_HOME:-}" ]; then extra+=(--dir "$STATTER_HOME"); fi
  else
    cli_require_home
  fi
  [ -f "$installer" ] || die "install.sh not found next to statter.sh ($installer)"
  exec bash "$installer" "$cmd" ${extra[@]+"${extra[@]}"} "$@"
}

cmd_version() {
  local v=""
  CLI_CONTEXT="statter version"
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    [ "$CLI_SHIFT" -gt 0 ] || usage_error "unknown argument: $1"
    shift "$CLI_SHIFT"
  done
  if [ "$WANT_HELP" = true ]; then say "Usage: statter version [--dir <path>]"; exit 0; fi
  if cli_find_home; then
    v="$(cli_env_get STATTER_VERSION)"
    say "statter ${v:-local} ($HOME_DIR)"
  else
    say "statter (no installation found)"
  fi
}

main() {
  local cmd="${1:-}"
  case "$cmd" in
    "") cli_help >&2; exit 2 ;;
    help | -h | --help)
      shift
      case "${1:-}" in
        "") cli_help ;;
        config) help_config ;;
        mail) help_mail ;;
        domain) help_domain ;;
        storage) help_storage ;;
        oauth) help_oauth ;;
        license) help_license ;;
        admin) help_admin ;;
        install | upgrade | status | forget-admin-password) help_delegated "$1" ;;
        *) printf 'ERROR: no help for "%s"\n' "$1" >&2; exit 2 ;;
      esac
      ;;
    version | --version | -V) shift; cmd_version "$@" ;;
    install | upgrade | status | forget-admin-password) shift; cmd_delegate "$cmd" "$@" ;;
    config) shift; cmd_config "$@" ;;
    mail) shift; cmd_mail "$@" ;;
    domain) shift; cmd_domain "$@" ;;
    storage) shift; cmd_storage "$@" ;;
    oauth) shift; cmd_oauth "$@" ;;
    license) shift; cmd_license "$@" ;;
    admin) shift; cmd_admin "$@" ;;
    *)
      printf 'ERROR: unknown command: %s\nRun "statter help" for the list.\n' "$cmd" >&2
      exit 2
      ;;
  esac
}

main "$@"
