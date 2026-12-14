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
  for f in "$SCRIPTS_DIR/statter.sh" "$SCRIPTS_DIR"/lib/cli-*.sh; do
    if grep -nE 'declare -A|mapfile|readarray|\$\{[A-Za-z_]+(,,|\^\^)\}|&>>' "$f"; then fail "bash 4 feature in $f"; fi
  done
}

t_scripts_do_not_pass_secrets_as_arguments() {
  # Guard against a flag that takes a secret value: every secret flag must be a *-stdin one.
  local f
  for f in "$SCRIPTS_DIR"/lib/cli-*.sh; do
    if grep -nE -- '--(password|api-key|client-secret|license-key|key)\)' "$f" | grep -v usage_error; then fail "$f accepts a secret as an argument"; fi
  done
}

t_shellcheck() {
  if ! command -v shellcheck >/dev/null 2>&1; then
    echo "SKIP: shellcheck is not installed"
    return 0
  fi
  shellcheck -x -S warning "$SCRIPTS_DIR/statter.sh" "$SCRIPTS_DIR"/lib/cli-*.sh || fail "shellcheck reported problems"
}

run_tests
