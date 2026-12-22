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

# The sandbox .env comes from selfhosted-init.sh without a domain: the quick start.
t_quick_start_does_not_take_80_and_443() {
  assert_env HTTP_PORT 7828
  assert_env HTTPS_PORT 7829
  assert_env PUBLIC_PORT 7828
  assert_env APP_SCHEME http
}

t_init_port_flag_sets_the_three_ports() {
  . "$STATTER_HOME/lib/selfhosted-common.sh"
  run "$BASH" "$STATTER_HOME/selfhosted-init.sh" --output "$SB/o.env" --port 9100
  assert_rc 0
  assert_eq 9100 "$(statter_env_get "$SB/o.env" HTTP_PORT)"
  assert_eq 9101 "$(statter_env_get "$SB/o.env" HTTPS_PORT)"
  assert_eq 9100 "$(statter_env_get "$SB/o.env" PUBLIC_PORT)"
  assert_contains "$OUT" "http://localhost:9100"
}

t_init_with_a_domain_keeps_80_and_443() {
  . "$STATTER_HOME/lib/selfhosted-common.sh"
  run "$BASH" "$STATTER_HOME/selfhosted-init.sh" --output "$SB/o.env" --domain example.com
  assert_rc 0
  assert_eq 80 "$(statter_env_get "$SB/o.env" HTTP_PORT)"
  assert_eq 443 "$(statter_env_get "$SB/o.env" HTTPS_PORT)"
  assert_eq "" "$(statter_env_get "$SB/o.env" PUBLIC_PORT)"
  assert_eq 1 "$(grep -c '^PUBLIC_PORT=$' "$SB/o.env")"
}

t_init_refuses_a_port_with_a_domain_or_a_bad_port() {
  local p
  run "$BASH" "$STATTER_HOME/selfhosted-init.sh" --output "$SB/o.env" --domain example.com --port 9100
  assert_rc 2
  assert_contains "$ERR" "80 and 443"
  for p in 80 443 1023 65535 70000 abc "" 09100; do
    run "$BASH" "$STATTER_HOME/selfhosted-init.sh" --output "$SB/o.env" --port "$p"
    if [ -z "$p" ]; then assert_rc 0 "an empty --port means the default"; rm -f "$SB/o.env"; else assert_rc 2 "port [$p]"; fi
  done
  assert_file_missing "$SB/o.env"
}

t_render_env_without_and_with_a_domain() {
  . "$STATTER_HOME/lib/selfhosted-common.sh"
  statter_render_env "$STATTER_HOME/.env.selfhosted.example" "$SB/a.env" "" "" "" "" ""
  assert_eq "7828 7829 7828" "$(statter_env_get "$SB/a.env" HTTP_PORT) $(statter_env_get "$SB/a.env" HTTPS_PORT) $(statter_env_get "$SB/a.env" PUBLIC_PORT)"
  statter_render_env "$STATTER_HOME/.env.selfhosted.example" "$SB/b.env" "" "" "" "" "" 8080
  assert_eq "8080 8081 8080" "$(statter_env_get "$SB/b.env" HTTP_PORT) $(statter_env_get "$SB/b.env" HTTPS_PORT) $(statter_env_get "$SB/b.env" PUBLIC_PORT)"
  statter_render_env "$STATTER_HOME/.env.selfhosted.example" "$SB/c.env" example.com "" "" "" "" 8080
  assert_eq "80 443 " "$(statter_env_get "$SB/c.env" HTTP_PORT) $(statter_env_get "$SB/c.env" HTTPS_PORT) $(statter_env_get "$SB/c.env" PUBLIC_PORT)" "a domain ignores the port"
}

t_install_dry_run_reports_the_ports() {
  run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --version 0.0.0
  assert_rc 0
  assert_contains "$OUT" "HTTP_PORT=7828 HTTPS_PORT=7829 PUBLIC_PORT=7828"
  run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --version 0.0.0 --port 9100
  assert_rc 0
  assert_contains "$OUT" "HTTP_PORT=9100 HTTPS_PORT=9101 PUBLIC_PORT=9100"
  run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --version 0.0.0 --domain example.com --admin-email me@example.com
  assert_rc 0
  assert_contains "$OUT" "HTTP_PORT=80 HTTPS_PORT=443 PUBLIC_PORT="
  assert_file_missing "$SB/fresh"
}

t_install_refuses_a_bad_or_conflicting_port() {
  local p
  run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --port 9100 --domain example.com
  assert_rc 2
  assert_contains "$ERR" "80 and 443"
  for p in 80 443 70000 abc; do
    run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --port "$p"
    assert_rc 2 "port [$p]"
  done
  assert_file_missing "$SB/fresh"
}

t_an_existing_env_with_80_and_443_is_not_touched() {
  make_lib
  . "$STATTER_HOME/lib/selfhosted-common.sh"
  statter_env_set "$ENV_F" HTTP_PORT 80
  statter_env_set "$ENV_F" HTTPS_PORT 443
  statter_env_set "$ENV_F" PUBLIC_PORT ""
  cp "$ENV_F" "$SB/env.before"
  cat >"$SB/setup.sh" <<SCRIPT
. "$SB/install-lib.sh"
set +e +u
trap - EXIT
. "$STATTER_HOME/lib/selfhosted-common.sh"
LOCAL=true; DRY_RUN=false; FORCE=false; DOMAIN=""; PORT=9100
ENV_FILE="$ENV_F"; TEMPLATE="$STATTER_HOME/.env.selfhosted.example"
setup_env
SCRIPT
  run "$BASH" "$SB/setup.sh"
  assert_rc 0
  assert_contains "$OUT" "Keeping the existing"
  cmp -s "$SB/env.before" "$ENV_F" || fail ".env changed: $(diff "$SB/env.before" "$ENV_F" | head -c 400)"
}

run_tests
