#!/usr/bin/env bash
#   curl -sSL https://statter.space/install.sh | sudo bash
#   curl -sSL https://statter.space/install.sh | sudo bash -s -- \
#     --domain statter.example.com --admin-email you@example.com --version 1.0.0
#
# Safer: download, read, then run.
#   curl -sSLo install.sh https://statter.space/install.sh && less install.sh && sudo bash install.sh
#
# Usage: install.sh [install|upgrade|status|configure|forget-admin-password] [options]
#
# configure: change the Advanced settings of an existing installation later (reverse proxy, ports,
#   storage, workers, database & cache); `statter configure` runs it. On a terminal it walks the
#   same groups as Advanced: each shows the current state and asks "Change this?" (Enter = No), and
#   every field offers the current value (Enter keeps it; secrets are never shown, Enter keeps
#   them). With --yes or without a terminal only what is given changes: the Advanced options below
#   and the STATTER_* variables, plus --direct (no proxy of your own any more),
#   --no-private-targets, --no-storage, --bundled-database and --bundled-redis. It then shows the
#   changes (was -> new, secrets hidden) and the services to restart, asks before risky ones
#   (moving the database or Redis: data is NOT copied; address, ports, leaving your proxy) and
#   before writing (No by default; --yes answers both), keeps the old .env as .env.bak.<date>,
#   restarts only the affected services and waits until they are healthy. --dry-run only prints
#   the changes. Not here: the domain (statter domain set), the version (upgrade), the generated
#   secrets and the bootstrap administrator.
#
#   --dir <path>            install directory (default /opt/statter, or ~/statter without root)
#   --domain <host>         public hostname; https with automatic certificates, plus
#                           status.<host>; takes ports 80 and 443. Default: plain http on
#                           http://localhost:7828 (a non-standard port, so 80/443 stay free)
#   --http-port <n>         without --domain: serve on http://localhost:<n> (1024-65535)
#   --https-port <n>        without --domain: the HTTPS port the proxy publishes too (default: the
#                           HTTP port + 1). Both only for a new .env, like every option below
#   --behind-proxy          your own reverse proxy (nginx, Cloudflare, AWS ALB, Traefik, ...) in
#                           front terminates TLS and forwards plain HTTP to Statter: Caddy issues no
#                           certificates and listens on --http-port (default 7828). Needs --domain
#                           and --trusted-proxies
#   --trusted-proxies <list>  with --behind-proxy: addresses / CIDRs of your proxy as Statter sees
#                           them, comma-separated (a proxy on this machine: 172.16.0.0/12, the Docker
#                           gateways; another host: its address; or private_ranges).
#                           X-Forwarded-For/-Proto are taken only from them
#   --allow-any-proxy       accept 0.0.0.0/0 or ::/0 in --trusted-proxies: then ANY client can forge
#                           its IP (X-Forwarded-For) and get around rate limits. Not recommended
#   --proxy-hops <n>        with --behind-proxy: proxies between clients and Statter, 1-9 (default 1;
#                           2 = e.g. Cloudflare in front of your nginx)
#   --public-scheme <s>     with --behind-proxy: https (default) or http, what browsers use
#   --bind-address <ip>     the address Caddy's ports are published on (default every interface;
#                           127.0.0.1 when your proxy runs on this machine)
#   --admin-email <email>   first administrator; a password is generated and shown once
#   --worker-region <r>     region of the bundled worker: stockholm (default), london, new-york, toronto or singapore
#   --worker-concurrency <n>  checks the bundled worker runs at once, 1-200 (default 10)
#   --allow-private-targets let monitors reach private addresses (LAN, other containers, cloud
#                           metadata at 169.254.169.254). Whoever can create a monitor can then
#                           probe that network (SSRF); off by default
#   --s3-bucket <name>      S3-compatible bucket for uploads (avatars, logos); off without it.
#                           Needs --s3-access-key-id and STATTER_S3_SECRET_KEY
#   --s3-region <name>      default us-east-1 (Cloudflare R2: auto)
#   --s3-endpoint <url>     S3 API URL of a store that is not AWS S3 (R2, B2, MinIO, ...)
#   --s3-public-endpoint <url>  the address browsers upload to (default: the endpoint)
#   --s3-path-style true|false  default true with an endpoint, else false
#   --s3-access-key-id <id> key id of a key limited to this bucket
#
# Secrets never go on the command line (it shows in the process list). Pass them in the
# environment; with sudo keep them with --preserve-env (sudo drops the environment otherwise):
#   STATTER_DATABASE_URL    an external PostgreSQL instead of the bundled one:
#                           postgres://user:password@host:5432/db[?sslmode=verify-full]
#   STATTER_REDIS_URL       an external Redis instead of the bundled one: redis[s]://[:password@]host:6379
#   STATTER_S3_SECRET_KEY   the secret access key for --s3-access-key-id
#   e.g. sudo --preserve-env=STATTER_DATABASE_URL bash install.sh --yes --admin-email you@example.com
# Not localhost in a URL: inside a container that is the container itself; a server on this
# machine is host.docker.internal. Percent-encode special characters of the password (@ is %40).
#   --no-bootstrap-admin    knowingly skip it: the first person to register becomes the admin
#   --version <x.y.z|latest>  release to install (default latest)
#   --yes                   never ask; use flags and defaults
#   --install-docker        install Docker with https://get.docker.com when it is missing
#   --dry-run               print what would happen; change and download nothing (without a clone or
#                           an installation only the installer's own modules are fetched, into a
#                           temporary directory, to run at all)
#   --local                 use the files of the clone this script runs from and build the images
#                           (for trying a checkout before any release exists); needs no root.
#                           When all five statter-{api,web,worker,scheduler,status}:local images
#                           already exist they are used as they are (code changes are not tracked):
#                           pass --rebuild to build them again
#   --build-only            with --local: only build the images (BuildKit cache included) and stop;
#                           starts nothing and does not create or change .env. A later --local then
#                           starts from these images without building
#   --rebuild               with --local: build the images even when they already exist
#   --force                 install: overwrite an existing .env (backs it up first; ENCRYPTION KEYS
#                           CHANGE). Upgrade: not used
#   --reset-data            install: when a new .env is written but the database volume of an
#                           earlier installation is still there (its password would not match),
#                           delete that volume. ALL DATA IN IT IS LOST. Asks first, unless --yes.
#                           Without it the installer offers to restore the previous .env and, with
#                           --yes or Enter, deletes nothing and stops
#   --no-backup             upgrade: skip the pg_dump (an external database is never dumped: back
#                           it up with your provider's snapshots or your own pg_dump)
#
# Release images vs. a local build: without --local the images are pulled (nothing is built). To
# build once and install later from a clone:
#   scripts/install.sh --local --build-only    # build statter-*:local, start nothing
#   scripts/install.sh --local                 # install with the images built above
#
# Environment: STATTER_REPO (default statterdotspace/statter), STATTER_RELEASE_BASE,
# STATTER_IMAGE_PREFIX, STATTER_WAIT_TIMEOUT (seconds, default 300), STATTER_BIN_DIR (where the
# `statter` command is linked; default /usr/local/bin).
#
# After the installation `statter help` manages the instance (domain, config, license, start/stop,
# logs, backup/restore, uninstall, ...)
# without editing .env by hand; `statter upgrade` runs this script's upgrade.
# Test only: STATTER_SKIP_DOCKER=1 skips every docker call and the port check, so the file
# handling can be exercised on a machine without Docker. STATTER_TTY=<file> reads the answers
# (keys, one line per screen) from a file instead of /dev/tty and lets the screens run without
# a real terminal.
#
# On a terminal (no --yes, TERM not "dumb", not a dry run) a fresh install shows colored screens
# for whatever --domain / --admin-email did not already answer (Advanced adds groups for the
# directory, version, ports, storage, workers and an external database / Redis, each skipped
# with Enter), then an install screen with a
# progress bar per image (a line per service when building with --local) and a line per container
# while it becomes healthy; docker's own output goes to a log that is kept only when a step fails.
# The final screen waits for Enter; after it the plain summary (password included) is printed into
# the normal scrollback. NO_COLOR is honored. Without a terminal, or with --yes, the output is plain
# text as always.
# With a domain the install checks that it and status.<domain> point at this server (the system's
# resolver: dig, host or getent, compared with this machine's own addresses; nothing else is
# asked). Records pointing elsewhere: on a terminal Continue anyway / Stop / Check again (Enter),
# otherwise a warning; no lookup tool, a timeout or a server behind NAT is a warning. Behind your
# own proxy only a missing record is mentioned. Missing Docker gets a screen too (Stop by default).
# upgrade and status have screens of their own (status only when stdout is the terminal too).
# forget-admin-password first asks the api CLI (list-admins) whether the account exists; without
# a terminal it removes the password only for an existing account, or with --yes (unchecked).
#
# Nothing downloaded is ever passed to eval. Files are fetched into a temporary directory,
# checked against SHA256SUMS and only then moved into the install directory.
# Everything runs from main(), at the end: a truncated download executes nothing.
#
# This file is only the bootstrap; the installer is in lib/ (STATTER_INSTALL_LIBS of
# lib/selfhosted-common.sh). From a clone or an installation the modules are read from lib/ next to
# this file. Without one (curl | bash) they are downloaded from the release of --version (else the
# latest), checked against its SHA256SUMS and only then sourced.

set -euo pipefail

STATTER_REPO="${STATTER_REPO:-statterdotspace/statter}"
STATTER_RELEASE_BASE="${STATTER_RELEASE_BASE:-https://github.com/${STATTER_REPO}/releases/download}"
# Where this file is (empty under curl | bash) and the private temporary directory of this run.
SCRIPT_DIR=""
WORK_DIR=""

usage() { sed -n '2,/^set -euo/p' "${BASH_SOURCE[0]:-/dev/null}" 2>/dev/null | sed '$d' | sed 's/^# \{0,1\}//' || true; }

boot_die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

boot_valid_version() { grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.]+)?$' <<<"$1"; }

fetch() { # <url> <file>
  curl --proto '=https' --tlsv1.2 -fsSL --retry 3 --connect-timeout 15 --max-time 300 -o "$2" "$1"
}

boot_sha256() { # <file>: the hex digest
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | cut -d' ' -f1
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | cut -d' ' -f1
  else
    openssl dgst -sha256 -r "$1" | cut -d' ' -f1
  fi
}

# boot_verify <dir> <file...>: each file must match its line in <dir>/SHA256SUMS.
boot_verify() {
  local dir="$1" f expected
  shift
  for f in "$@"; do
    expected="$(awk -v f="$f" '$2 == f || $2 == "*" f {print $1; exit}' "$dir/SHA256SUMS")"
    [ -n "$expected" ] || boot_die "$f is not listed in SHA256SUMS; refusing to install"
    [ "$expected" = "$(boot_sha256 "$dir/$f")" ] || boot_die "checksum mismatch for $f; refusing to install"
  done
}

# The version of the latest release (the tag GitHub redirects to), or a stop.
boot_latest_version() {
  local final v
  final="$(curl --proto '=https' --proto-redir '=https' --tlsv1.2 -sSL -o /dev/null --connect-timeout 15 \
    -w '%{url_effective}' "https://github.com/${STATTER_REPO}/releases/latest" 2>/dev/null || true)"
  case "$final" in
    */releases/tag/v*) v="${final##*/releases/tag/v}" ;;
    *) boot_die "could not find the latest release of ${STATTER_REPO}. Pass --version x.y.z" ;;
  esac
  boot_valid_version "$v" || boot_die "the latest release tag is not a plain version (got '$v'). Pass --version x.y.z"
  printf '%s' "$v"
}

# boot_load <dir>: selfhosted-common.sh, then the modules it lists for the installer.
boot_load() {
  local m
  # shellcheck source=lib/selfhosted-common.sh
  . "$1/selfhosted-common.sh"
  for m in $STATTER_INSTALL_LIBS; do
    [ -f "$1/$m" ] || boot_die "$1/$m is missing; run the installer of a release again to restore it"
    # shellcheck disable=SC1090
    . "$1/$m"
  done
}

# boot_download <arguments>: the modules of the release of --version (else the latest) into
# WORK_DIR, each checked against SHA256SUMS before anything of it runs.
boot_download() {
  local version=latest prev="" a f base
  for a in "$@"; do
    if [ "$prev" = --version ]; then version="${a#v}"; fi
    prev="$a"
  done
  command -v curl >/dev/null 2>&1 || boot_die "curl is required"
  if [ "$version" = latest ]; then
    version="$(boot_latest_version)" || exit 1
  elif ! boot_valid_version "$version"; then
    printf "ERROR: --version must look like 1.2.3 or be 'latest'\nRun with --help for usage.\n" >&2
    exit 2
  fi
  WORK_DIR="$(mktemp -d "${TMPDIR:-/tmp}/statter-install.XXXXXX")"
  trap 'rm -rf "$WORK_DIR"' EXIT
  base="$STATTER_RELEASE_BASE/v$version"
  printf 'Fetching the installer of Statter %s from %s ...\n' "$version" "$STATTER_RELEASE_BASE"
  for f in SHA256SUMS selfhosted-common.sh; do
    fetch "$base/$f" "$WORK_DIR/$f" || boot_die "could not download $base/$f"
  done
  boot_verify "$WORK_DIR" selfhosted-common.sh
  bash -n "$WORK_DIR/selfhosted-common.sh" || boot_die "selfhosted-common.sh does not parse"
  # shellcheck source=lib/selfhosted-common.sh
  . "$WORK_DIR/selfhosted-common.sh"
  for f in $STATTER_INSTALL_LIBS; do
    fetch "$base/$f" "$WORK_DIR/$f" || boot_die "could not download $base/$f"
  done
  # shellcheck disable=SC2086
  boot_verify "$WORK_DIR" $STATTER_INSTALL_LIBS
  for f in $STATTER_INSTALL_LIBS; do bash -n "$WORK_DIR/$f" || boot_die "$f does not parse"; done
}

main() {
  local src="${BASH_SOURCE[0]:-}"
  umask 077
  if [ -n "$src" ] && [ -f "$src" ]; then SCRIPT_DIR="$(cd "$(dirname "$src")" && pwd)"; fi
  if [ -n "$SCRIPT_DIR" ] && [ -f "$SCRIPT_DIR/lib/selfhosted-common.sh" ]; then
    boot_load "$SCRIPT_DIR/lib"
  else
    case " $* " in *" -h "* | *" --help "*) usage; exit 0 ;; esac
    case " $* " in *" --local "*) boot_die "--local must run from a clone: scripts/install.sh --local" ;; esac
    boot_download "$@"
    boot_load "$WORK_DIR"
  fi
  install_main "$@"
}

main "$@"
