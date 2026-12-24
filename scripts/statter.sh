#!/usr/bin/env bash
# The `statter` command: this file parses the command and dispatches; the commands are in
# lib/cli-*.sh, sourced in the order of STATTER_CLI_LIBS (lib/selfhosted-common.sh).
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

# selfhosted-common.sh first: it lists the other modules (STATTER_CLI_LIBS).
cli_source() { # <module>
  if [ ! -f "$SCRIPT_DIR/lib/$1" ]; then
    printf 'ERROR: %s/lib/%s is missing; run "install.sh upgrade" to restore it.\n' "$SCRIPT_DIR" "$1" >&2
    exit 1
  fi
  # shellcheck disable=SC1090
  . "$SCRIPT_DIR/lib/$1"
}
cli_source selfhosted-common.sh
for module in $STATTER_CLI_LIBS; do cli_source "$module"; done

cli_help() {
  cat <<'EOF'
statter: manage a self-hosted Statter instance

Usage: statter <command> [options]

Setup and operation
  install                 install Statter (see install.sh --help)
  upgrade                 upgrade to the latest release (--version x.y.z for a specific one)
  status                  show services, version and address
  forget-admin-password   remove BOOTSTRAP_ADMIN_PASSWORD from .env after the first sign-in
  start|stop|restart [service…]   start (and wait until healthy), stop, or recreate after a change
  logs [service…] [-f] [--tail N] the logs of the services
  backup [--include-env] [--keep N]   dump the database (bundled or external) into backups/
  restore <backup>        replace the database with a backup (asks; saves the current one first)
  uninstall [--purge-data]  remove the containers; data volumes and .env stay unless asked

Configuration
  configure                   change reverse proxy, ports, storage, workers, database & cache
                              later: the install screens again, current values as defaults
  config list|get|set|unset   read and change any .env setting safely
  domain set <host>           public hostname, HTTPS and the DNS records to create
  storage set|status|unset    optional S3-compatible bucket for file uploads
  license status|activate|deactivate
  admin list|reset-password <email>

  help [command]          this text, or the help of one command
  version                 installed version

Mail, sign-in providers and registration are set in the web UI: Settings → Instance.
Every command accepts --dir <path>, --yes, --dry-run, --no-restart and --help.
The installation is found through --dir, STATTER_HOME, the script's directory, /opt/statter, ~/statter.

Examples
  statter domain set statter.example.com --check-dns
  printf '%s\n' "$SECRET" | statter storage set --bucket my-bucket --access-key-id AKIA... --secret-key-stdin
  statter backup --keep 7
  statter logs api -f
  statter configure
  statter configure --yes --worker-concurrency 20
  statter config set WORKER_CONCURRENCY 20
  printf '%s\n' "$KEY" | statter license activate
  statter upgrade
EOF
}

help_delegated() { # <command>
  case "$1" in
    install) say "Usage: statter install [--domain <host>] [--admin-email <email>] [--version <x.y.z>] [--dir <path>] [--yes] [--dry-run]" ;;
    upgrade) say "Usage: statter upgrade [--version <x.y.z|latest>] [--no-backup] [--dry-run] [--dir <path>]" ;;
    status) say "Usage: statter status [--dir <path>]" ;;
    configure)
      say "Usage: statter configure [--yes] [--dry-run] [--dir <path>] [Advanced options]"
      say "Without options, on a terminal: the Advanced groups of the installer with the current values as"
      say "defaults (Enter keeps them). With options (and --yes, or without a terminal) only those change:"
      say "  --behind-proxy --trusted-proxies <cidrs> --proxy-hops <n> --public-scheme <s> --bind-address <ip>"
      say "  --direct --http-port <n> --https-port <n> --worker-region <r> --worker-concurrency <n>"
      say "  --allow-private-targets | --no-private-targets   --s3-* | --no-storage"
      say "  --bundled-database --bundled-redis; secrets only in STATTER_DATABASE_URL, STATTER_REDIS_URL,"
      say "  STATTER_S3_SECRET_KEY. The changes are shown first; .env is backed up, only the affected"
      say "  services restart. Moving the database or Redis does NOT copy data."
      ;;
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
    v="$(env_get STATTER_VERSION)"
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
        domain) help_domain ;;
        storage) help_storage ;;
        license) help_license ;;
        admin) help_admin ;;
        start | stop | restart | logs) help_ops "$1" ;;
        backup) help_backup ;;
        restore) help_restore ;;
        uninstall) help_uninstall ;;
        install | upgrade | status | configure | forget-admin-password) help_delegated "$1" ;;
        *) printf 'ERROR: no help for "%s"\n' "$1" >&2; exit 2 ;;
      esac
      ;;
    version | --version | -V) shift; cmd_version "$@" ;;
    install | upgrade | status | configure | forget-admin-password) shift; cmd_delegate "$cmd" "$@" ;;
    config) shift; cmd_config "$@" ;;
    domain) shift; cmd_domain "$@" ;;
    storage) shift; cmd_storage "$@" ;;
    license) shift; cmd_license "$@" ;;
    admin) shift; cmd_admin "$@" ;;
    start | stop | restart) shift; cmd_ops "$cmd" "$@" ;;
    logs) shift; cmd_logs "$@" ;;
    backup) shift; cmd_backup "$@" ;;
    restore) shift; cmd_restore "$@" ;;
    uninstall) shift; cmd_uninstall "$@" ;;
    *)
      printf 'ERROR: unknown command: %s\nRun "statter help" for the list.\n' "$cmd" >&2
      exit 2
      ;;
  esac
}

main "$@"
