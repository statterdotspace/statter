#!/usr/bin/env bash
# Source it from a test-*.sh file, then call `run_tests`.
#
# Hermetic by construction: HOME, TMPDIR, STATTER_HOME and STATTER_BIN_DIR all live inside the
# sandbox, commands run under `env -i` with a PATH that puts docker/curl/wget/DNS stubs first, and
# any network attempt fails the test.

TESTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCRIPTS_DIR="$(cd "$TESTS_DIR/.." && pwd)"
REPO_ROOT="$(cd "$SCRIPTS_DIR/.." && pwd)"

TEST_FAILED_MSG=""

fail() {
  printf '    FAIL: %s\n' "$*" >&2
  exit 1
}

assert_eq() { # <expected> <actual> [message]
  [ "$1" = "$2" ] || fail "${3:-values differ}: expected [$1], got [$2]"
}

assert_contains() { # <haystack> <needle> [message]
  case "$1" in *"$2"*) ;; *) fail "${3:-missing text}: [$2] not found in: $(printf '%s' "$1" | head -c 600)" ;; esac
}

assert_not_contains() { # <haystack> <needle> [message]
  case "$1" in *"$2"*) fail "${3:-unexpected text}: [$2] found in: $(printf '%s' "$1" | head -c 600)" ;; esac
}

assert_rc() { # <expected> [message]
  [ "$RC" = "$1" ] || fail "${2:-exit code}: expected $1, got $RC; stdout: $(printf '%s' "$OUT" | head -c 400); stderr: $(printf '%s' "$ERR" | head -c 400)"
}

assert_file_mode() { # <mode> <file>
  local m
  m="$(stat -c '%a' "$2" 2>/dev/null || stat -f '%Lp' "$2")"
  [ "$m" = "$1" ] || fail "mode of $2: expected $1, got $m"
}

assert_file_exists() { [ -e "$1" ] || fail "${2:-file missing}: $1"; }
assert_file_missing() { [ ! -e "$1" ] || fail "${2:-file should not exist}: $1"; }

assert_env() { # <key> <expected>: value of a key in the sandbox .env
  assert_eq "$2" "$(env_value "$1")" "value of $1 in .env"
}

log_has() { grep -Eq -e "$1" "$STUB_DIR/log" 2>/dev/null; }
assert_log() { log_has "$1" || fail "docker was not called as /$1/; log: $(cat "$STUB_DIR/log" 2>/dev/null | head -c 800)"; }
assert_no_log() { ! log_has "$1" || fail "docker was called as /$1/; log: $(cat "$STUB_DIR/log" | head -c 800)"; }
log_count() { grep -Ec -e "$1" "$STUB_DIR/log" 2>/dev/null || true; }

sha256_str() { printf '%s' "$1" | openssl dgst -sha256 -r | cut -d' ' -f1; }

env_value() { grep -E "^$1=" "$ENV_F" | tail -n 1 | cut -d= -f2-; }

# A minimal template for when the repository has none (the real one is preferred).
write_fallback_template() {
  cat >"$1" <<'EOF'
APP_SCHEME=http
APP_DOMAIN=localhost
STATUS_DOMAIN=status.localhost
HTTP_PORT=80
HTTPS_PORT=443
PUBLIC_PORT=
JWT_SECRET=change-me
INTERNAL_API_KEY=change-me
MONITOR_SECRETS_KEY=change-me
INTEGRATION_SECRETS_KEYS=k1:change-me
POSTGRES_USER=statter
POSTGRES_PASSWORD=change-me
POSTGRES_DB=statter
REDIS_PASSWORD=change-me
BOOTSTRAP_ADMIN_EMAIL=
BOOTSTRAP_ADMIN_PASSWORD=
AWS_S3_BUCKET=
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_ENDPOINT=
AWS_PUBLIC_ENDPOINT=
AWS_FORCE_PATH_STYLE=false
WORKER_REGION=stockholm
WORKER_CONCURRENCY=10
# RETENTION_HISTORY_DAYS=
# LICENSE_KEY=
EOF
}

# Refuses to go on when anything points outside the sandbox.
sandbox_new() {
  SB="$(mktemp -d "${TEST_ROOT:-${TMPDIR:-/tmp}}/sb.XXXXXX")" || exit 1
  SB="$(cd "$SB" && pwd -P)"
  mkdir -p "$SB/home" "$SB/tmp" "$SB/inst/lib" "$SB/bin" "$SB/stubs" "$SB/state"
  cp "$TESTS_DIR"/stubs/* "$SB/stubs/"
  STUB_DIR="$SB/state"
  : >"$STUB_DIR/log"
  H_HOME="$SB/home"
  H_TMP="$SB/tmp"
  STATTER_HOME="$SB/inst"
  STATTER_BIN_DIR="$SB/bin"
  ENV_F="$STATTER_HOME/.env"

  cp "$SCRIPTS_DIR/statter.sh" "$SCRIPTS_DIR/install.sh" "$SCRIPTS_DIR/selfhosted-init.sh" "$STATTER_HOME/"
  cp "$SCRIPTS_DIR"/lib/*.sh "$STATTER_HOME/lib/"
  cp "$REPO_ROOT/infra/docker/docker-compose.selfhosted.yml" "$STATTER_HOME/docker-compose.yml"
  cp "$REPO_ROOT/infra/docker/Caddyfile.selfhosted" "$STATTER_HOME/Caddyfile.selfhosted"
  # STATTER_TEST_TEMPLATE: try a template that is not (yet) the one in the repository.
  if [ -n "${STATTER_TEST_TEMPLATE:-}" ]; then
    cp "$STATTER_TEST_TEMPLATE" "$STATTER_HOME/.env.selfhosted.example"
  elif [ -f "$REPO_ROOT/infra/docker/.env.selfhosted.example" ]; then
    cp "$REPO_ROOT/infra/docker/.env.selfhosted.example" "$STATTER_HOME/.env.selfhosted.example"
  else
    write_fallback_template "$STATTER_HOME/.env.selfhosted.example"
  fi
  # The .env a fresh install would have, with real-looking values so the API-side checks are moot.
  env -i HOME="$H_HOME" TMPDIR="$H_TMP" PATH="/usr/bin:/bin" "$BASH" "$STATTER_HOME/selfhosted-init.sh" --output "$ENV_F" >/dev/null 2>&1 \
    || fail "could not render the sandbox .env"
  chmod 600 "$ENV_F"

  assert_in_sandbox "$STATTER_HOME"
  assert_in_sandbox "$STATTER_BIN_DIR"
  assert_in_sandbox "$H_HOME"
  assert_in_sandbox "$H_TMP"
  RUN_STDIN=""
  EXTRA_ENV=()
  # A slow stack must not slow a test down: the stub is instant, so a timeout means a bug.
  EXTRA_ENV+=(STATTER_WAIT_TIMEOUT=0)
}

assert_in_sandbox() {
  case "$(cd "$1" 2>/dev/null && pwd -P || printf '%s' "$1")" in
    "$SB" | "$SB"/*) ;;
    *) fail "refusing to run: $1 is outside the sandbox $SB" ;;
  esac
}

sandbox_check_clean() {
  [ ! -e "$STUB_DIR/network" ] || fail "something tried to use the network: $(cat "$STUB_DIR/network")"
}

sandbox_drop() { rm -rf "$SB"; }

# run <command…>: sets RC, OUT, ERR. Runs under `env -i`, stdin from RUN_STDIN (a file) or /dev/null.
run() {
  local stdin="${RUN_STDIN:-/dev/null}" home_env=()
  # NO_STATTER_HOME=1: let the command find its installation on its own.
  [ "${NO_STATTER_HOME:-}" = 1 ] || home_env=(STATTER_HOME="$STATTER_HOME")
  env -i HOME="$H_HOME" TMPDIR="$H_TMP" PATH="$SB/stubs:/usr/bin:/bin" LANG=C \
    STATTER_BIN_DIR="$STATTER_BIN_DIR" STUB_DIR="$STUB_DIR" \
    ${home_env[@]+"${home_env[@]}"} ${EXTRA_ENV[@]+"${EXTRA_ENV[@]}"} "$@" <"$stdin" >"$SB/out" 2>"$SB/err"
  RC=$?
  OUT="$(cat "$SB/out")"
  ERR="$(cat "$SB/err")"
  RUN_STDIN=""
}

# st <args…>: the installed `statter` command of the sandbox.
st() { run "$BASH" "$STATTER_HOME/statter.sh" "$@"; }

# with_stdin <text>: the next run reads this (one line) from stdin.
with_stdin() { printf '%s\n' "$1" >"$SB/stdin"; RUN_STDIN="$SB/stdin"; }

# with_tty <answers…>: the next runs get these answers on the "terminal".
with_tty() {
  : >"$SB/tty"
  local a
  for a in "$@"; do printf '%s\n' "$a" >>"$SB/tty"; done
  EXTRA_ENV+=(STATTER_TTY="$SB/tty")
}

stub_rc() { printf '%s\n' "$2" >"$STUB_DIR/rc.$1"; }
stub_out() { printf '%s\n' "$2" >"$STUB_DIR/out.$1"; }
stub_err() { printf '%s\n' "$2" >"$STUB_DIR/err.$1"; }

backups() { ls -1A "$STATTER_HOME" | grep -E '^\.env\.bak\.' || true; }
backup_count() { backups | grep -c . || true; }

# make_lib: $SB/install-lib.sh, install.sh without its last line (main "$@") plus its modules from
# scripts/lib, so a test can call the functions of the installer.
make_lib() {
  [ "$(tail -n 1 "$SCRIPTS_DIR/install.sh")" = 'main "$@"' ] || fail "install.sh no longer ends with main \"\$@\""
  sed '$d' "$SCRIPTS_DIR/install.sh" >"$SB/install-lib.sh"
  printf 'boot_load "%s/lib"\n' "$SCRIPTS_DIR" >>"$SB/install-lib.sh"
}

# make_release <dir>: the files of a release, flat, as the workflow publishes them.
make_release() {
  local r="$1" f
  mkdir -p "$r"
  cp "$STATTER_HOME/docker-compose.yml" "$r/docker-compose.selfhosted.yml"
  cp "$STATTER_HOME/Caddyfile.selfhosted" "$r/"
  cp "$STATTER_HOME/.env.selfhosted.example" "$r/env.selfhosted.example"
  cp "$SCRIPTS_DIR/selfhosted-init.sh" "$SCRIPTS_DIR/install.sh" "$SCRIPTS_DIR/statter.sh" "$SCRIPTS_DIR"/lib/*.sh "$r/"
  (cd "$r" && for f in *; do printf '%s  %s\n' "$(openssl dgst -sha256 -r "$f" | cut -d' ' -f1)" "$f"; done >"$SB/SHA256SUMS" && mv "$SB/SHA256SUMS" SHA256SUMS)
}

run_tests() {
  local fn pass=0 failed=0 file
  file="$(basename "${BASH_SOURCE[1]}")"
  for fn in $(declare -F | awk '{print $3}' | grep '^t_'); do
    if ( sandbox_new; "$fn"; sandbox_check_clean; sandbox_drop ) >"${TEST_ROOT:-${TMPDIR:-/tmp}}/test.log" 2>&1; then
      printf '  ok   %s: %s\n' "$file" "$fn"
      pass=$((pass + 1))
    else
      printf '  FAIL %s: %s\n' "$file" "$fn"
      sed 's/^/       /' "${TEST_ROOT:-${TMPDIR:-/tmp}}/test.log"
      failed=$((failed + 1))
    fi
  done
  printf '%s passed, %s failed\n' "$pass" "$failed" >"$TEST_ROOT/result.$file"
  [ "$failed" -eq 0 ]
}
