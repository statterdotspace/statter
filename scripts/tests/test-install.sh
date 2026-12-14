#!/usr/bin/env bash
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

# install.sh runs main() on its last line; the helpers are tested by sourcing a copy without it.
make_lib() {
  [ "$(tail -n 1 "$SCRIPTS_DIR/install.sh")" = 'main "$@"' ] || fail "install.sh no longer ends with main \"\$@\""
  sed '$d' "$SCRIPTS_DIR/install.sh" >"$SB/install-lib.sh"
}

make_release() { # <dir> [skip-cli]
  local r="$1" f
  mkdir -p "$r"
  cp "$STATTER_HOME/docker-compose.yml" "$r/docker-compose.selfhosted.yml"
  cp "$STATTER_HOME/Caddyfile.selfhosted" "$r/"
  cp "$STATTER_HOME/.env.selfhosted.example" "$r/env.selfhosted.example"
  cp "$SCRIPTS_DIR/selfhosted-init.sh" "$SCRIPTS_DIR/install.sh" "$SCRIPTS_DIR/lib/selfhosted-common.sh" "$r/"
  if [ "${2:-}" != skip-cli ]; then
    cp "$SCRIPTS_DIR/statter.sh" "$SCRIPTS_DIR"/lib/cli-*.sh "$r/"
  fi
  (cd "$r" && for f in *; do printf '%s  %s\n' "$(openssl dgst -sha256 -r "$f" | cut -d' ' -f1)" "$f"; done >"$SB/SHA256SUMS" && mv "$SB/SHA256SUMS" SHA256SUMS)
}

# stage + place with fetch replaced by a copy from the release directory (no network).
stage_and_place() { # <release dir>
  cat >"$SB/stage.sh" <<SCRIPT
. "$SB/install-lib.sh"
set +e +u
trap - EXIT
fetch() { f="\$(basename "\$1")"; [ -f "$1/\$f" ] || return 1; cp "$1/\$f" "\$2"; }
DIR="$SB/target"; WORK_DIR="$SB/work"; VERSION=0.0.0; STATTER_RELEASE_BASE=https://example.invalid
mkdir -p "\$DIR"
stage_release || exit 7
place_release
link_cli
echo "CLI_STAGED=\$CLI_STAGED HINT=\$CLI_HINT"
SCRIPT
  run "$BASH" "$SB/stage.sh"
}

t_help_still_works() {
  run "$BASH" "$STATTER_HOME/install.sh" --help
  assert_rc 0
  assert_contains "$OUT" "Usage: install.sh"
  assert_contains "$OUT" "STATTER_BIN_DIR"
}

t_dry_run_creates_nothing() {
  run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --domain example.com --admin-email me@example.com --dir "$SB/fresh/inst" --version 0.0.0
  assert_rc 0
  assert_contains "$OUT" "[dry-run]"
  assert_contains "$OUT" "link the 'statter' command"
  assert_file_missing "$SB/fresh"
  assert_eq "" "$(find "$H_HOME" "$STATTER_BIN_DIR" -mindepth 1 | head -n 1)" "nothing in HOME or the bin directory"
}

t_dry_run_through_the_statter_command() {
  st install --dry-run --yes --domain example.com --admin-email me@example.com --dir "$SB/fresh/inst" --version 0.0.0
  assert_rc 0
  assert_contains "$OUT" "[dry-run]"
  assert_file_missing "$SB/fresh"
}

t_stage_and_place_install_the_command_and_link_it() {
  make_lib
  make_release "$SB/rel"
  stage_and_place "$SB/rel"
  assert_rc 0
  assert_contains "$OUT" "CLI_STAGED=true HINT=statter"
  assert_file_mode 755 "$SB/target/statter.sh"
  for m in core api config mail domain oauth license admin; do
    assert_file_exists "$SB/target/lib/cli-$m.sh"
    assert_file_mode 644 "$SB/target/lib/cli-$m.sh"
  done
  assert_eq "$SB/target/statter.sh" "$(readlink "$STATTER_BIN_DIR/statter")"
  assert_contains "$OUT" "Checksums verified"
}

t_release_without_the_command_is_still_installable() {
  make_lib
  make_release "$SB/rel" skip-cli
  stage_and_place "$SB/rel"
  assert_rc 0
  assert_contains "$OUT" "CLI_STAGED=false"
  assert_contains "$ERR" "no 'statter' command files"
  assert_file_missing "$SB/target/statter.sh"
  assert_file_exists "$SB/target/install.sh"
  assert_file_missing "$STATTER_BIN_DIR/statter"
}

t_a_tampered_command_file_stops_the_install() {
  make_lib
  make_release "$SB/rel"
  printf '\n# tampered\n' >>"$SB/rel/cli-config.sh"
  stage_and_place "$SB/rel"
  assert_rc 1
  assert_contains "$ERR" "checksum mismatch for cli-config.sh"
  assert_file_missing "$SB/target/statter.sh"
}

t_an_existing_regular_file_is_never_replaced() {
  make_lib
  make_release "$SB/rel"
  printf 'mine\n' >"$STATTER_BIN_DIR/statter"
  stage_and_place "$SB/rel"
  assert_rc 0
  assert_eq "mine" "$(cat "$STATTER_BIN_DIR/statter")"
  assert_contains "$ERR" "left alone"
}

t_an_unwritable_bin_directory_gets_a_hint() {
  [ "$(id -u)" -ne 0 ] || { echo "SKIP: root can write anywhere"; return 0; }
  make_lib
  make_release "$SB/rel"
  chmod 555 "$STATTER_BIN_DIR"
  stage_and_place "$SB/rel"
  chmod 755 "$STATTER_BIN_DIR"
  assert_rc 0
  assert_contains "$OUT" "sudo ln -sf $SB/target/statter.sh"
  assert_file_missing "$STATTER_BIN_DIR/statter"
}

t_installed_command_runs_from_the_target() {
  make_lib
  make_release "$SB/rel"
  stage_and_place "$SB/rel"
  cp "$ENV_F" "$SB/target/.env"
  cp "$STATTER_HOME/docker-compose.yml" "$SB/target/docker-compose.yml"
  NO_STATTER_HOME=1 run "$BASH" "$STATTER_BIN_DIR/statter" config get APP_DOMAIN
  assert_rc 0
  assert_eq "localhost" "$OUT"
}

run_tests
