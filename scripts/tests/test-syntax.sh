#!/usr/bin/env bash
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

all_scripts() {
  ls "$SCRIPTS_DIR"/*.sh "$SCRIPTS_DIR"/lib/*.sh "$TESTS_DIR"/*.sh "$TESTS_DIR"/lib/*.sh "$TESTS_DIR"/stubs/*
}

t_every_script_parses() {
  local f
  for f in $(all_scripts); do
    "$BASH" -n "$f" || fail "syntax error in $f"
  done
}

t_scripts_are_executable_where_they_should_be() {
  for f in "$SCRIPTS_DIR/statter.sh" "$SCRIPTS_DIR/install.sh" "$TESTS_DIR/run.sh" "$TESTS_DIR"/stubs/*; do
    [ -x "$f" ] || fail "$f is not executable"
  done
}

t_no_script_uses_bash_4_features() {
  # Bash 3.2 (macOS) has no associative arrays, mapfile, ${var,,}, ${var^^} or &>>.
  local f
  for f in "$SCRIPTS_DIR"/*.sh "$SCRIPTS_DIR"/lib/*.sh; do
    if grep -nE 'declare -A|mapfile|readarray|\$\{[A-Za-z_]+(,,|\^\^)\}|&>>' "$f"; then fail "bash 4 feature in $f"; fi
  done
}

t_scripts_do_not_pass_secrets_as_arguments() {
  # Guard against a flag that takes a secret value: every secret flag must be a *-stdin one.
  local f
  for f in "$SCRIPTS_DIR"/lib/cli-*.sh; do
    if grep -nE -- '--(password|api-key|client-secret|license-key|key)\)' "$f" | grep -v usage_error; then fail "$f accepts a secret as an argument"; fi
  done
  # install.sh: the database / redis URLs and the S3 secret come from the environment or the screens.
  if grep -nE '(DATABASE_URL|REDIS_URL|S3_SECRET|ADMIN_PASSWORD)="\$2"' "$SCRIPTS_DIR/install.sh" "$SCRIPTS_DIR"/lib/install-*.sh; then
    fail "install.sh takes a secret from a command-line argument"
  fi
  grep -qE -- '--database-url \| --redis-url \| --s3-secret-key' "$SCRIPTS_DIR/lib/install-inputs.sh" \
    || fail "install.sh no longer refuses --database-url / --redis-url / --s3-secret-key explicitly"
}

t_shellcheck() {
  if ! command -v shellcheck >/dev/null 2>&1; then
    echo "SKIP: shellcheck is not installed"
    return 0
  fi
  shellcheck -x -S warning "$SCRIPTS_DIR"/*.sh "$SCRIPTS_DIR"/lib/*.sh || fail "shellcheck reported problems"
}

# The asset lists of selfhosted-common.sh are the one source: every module in scripts/lib is in
# them and every listed file exists, and the release workflow publishes all of scripts/lib.
t_release_assets_match_the_files() {
  local f listed on_disk
  . "$SCRIPTS_DIR/lib/selfhosted-common.sh"
  listed="$(statter_lib_assets | tr ' ' '\n' | sort)"
  on_disk="$(cd "$SCRIPTS_DIR/lib" && ls -1 ./*.sh | sed 's,^\./,,' | sort)"
  assert_eq "$on_disk" "$listed" "scripts/lib/*.sh against STATTER_INSTALL_LIBS + STATTER_CLI_LIBS"
  for f in $STATTER_INSTALL_LIBS; do
    case " $STATTER_CLI_LIBS " in *" $f "*) ;; *) case "$f" in install-*.sh) ;; *) fail "$f is an install module but not named install-*.sh" ;; esac ;; esac
  done
  for f in $STATTER_CLI_LIBS; do case "$f" in cli-*.sh) ;; *) fail "$f is a statter module but not named cli-*.sh" ;; esac; done
  for f in $STATTER_TOP_ASSETS; do
    case "$f" in
      env.selfhosted.example) assert_file_exists "$REPO_ROOT/infra/docker/.env.selfhosted.example" ;;
      *.sh) assert_file_exists "$SCRIPTS_DIR/$f" ;;
      *) assert_file_exists "$REPO_ROOT/infra/docker/$f" ;;
    esac
  done
  assert_eq 1 "$(printf '%s\n' $STATTER_INSTALL_LIBS | grep -c '^install-core.sh$')" "install-core.sh listed once"
  grep -q 'cp scripts/lib/\*.sh release-assets/' "$REPO_ROOT/.github/workflows/publish-images.yml.skip" \
    || fail "the release workflow does not publish every scripts/lib/*.sh"
}

run_tests
