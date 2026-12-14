#!/usr/bin/env bash
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

t_help_lists_commands() {
  st help
  assert_rc 0
  for c in config mail domain oauth license admin upgrade version; do assert_contains "$OUT" "$c"; done
  assert_contains "$OUT" "Examples"
}

t_every_command_has_help() {
  local c
  for c in config mail domain oauth license admin install upgrade status forget-admin-password; do
    st "$c" --help
    assert_rc 0 "$c --help"
    assert_contains "$OUT" "Usage" "$c --help"
    st help "$c"
    assert_rc 0 "help $c"
  done
  st mail setup --help
  assert_rc 0
  assert_contains "$OUT" "--password-stdin"
}

t_no_arguments_is_a_usage_error() {
  st
  assert_rc 2
  assert_contains "$ERR" "Usage"
}

t_unknown_command_is_a_usage_error() {
  st frobnicate
  assert_rc 2
  assert_contains "$ERR" "unknown command: frobnicate"
  st config frobnicate
  assert_rc 2
  st mail
  assert_rc 2
  st help frobnicate
  assert_rc 2
}

t_unknown_option_is_a_usage_error() {
  st config list --bogus
  assert_rc 2
  st mail status --bogus
  assert_rc 2
}

t_version_reads_the_installation() {
  printf 'STATTER_VERSION=9.8.7\n' >>"$ENV_F"
  st version
  assert_rc 0
  assert_contains "$OUT" "statter 9.8.7"
}

t_missing_installation_is_explained() {
  mkdir "$SB/empty"
  st config list --dir "$SB/empty"
  assert_rc 1
  assert_contains "$ERR" "no Statter installation found"
  assert_contains "$ERR" "--dir"
}

t_explicit_dir_beats_the_environment() {
  mkdir -p "$SB/other"
  st config list --dir "$SB/other"
  assert_rc 1 "an invalid --dir must not fall back to STATTER_HOME"
}

t_installation_is_found_through_a_symlink() {
  ln -s "$STATTER_HOME/statter.sh" "$STATTER_BIN_DIR/statter"
  NO_STATTER_HOME=1 run "$BASH" "$STATTER_BIN_DIR/statter" config get APP_DOMAIN
  assert_rc 0
  assert_eq "localhost" "$OUT"
}

t_clone_layout_is_supported() {
  mkdir -p "$SB/clone/infra/docker" "$SB/clone/scripts"
  cp "$STATTER_HOME/.env" "$SB/clone/infra/docker/.env"
  cp "$STATTER_HOME/docker-compose.yml" "$SB/clone/infra/docker/docker-compose.selfhosted.yml"
  cp "$STATTER_HOME/.env.selfhosted.example" "$SB/clone/infra/docker/"
  cp -R "$STATTER_HOME/lib" "$SB/clone/scripts/lib"
  cp "$STATTER_HOME/statter.sh" "$SB/clone/scripts/"
  NO_STATTER_HOME=1 run "$BASH" "$SB/clone/scripts/statter.sh" config set REGISTRATION_OPEN true
  assert_rc 0
  assert_eq "true" "$(grep '^REGISTRATION_OPEN=' "$SB/clone/infra/docker/.env" | cut -d= -f2)"
  assert_log "--project-directory $SB/clone/infra/docker --env-file $SB/clone/infra/docker/.env -f $SB/clone/infra/docker/docker-compose.selfhosted.yml up -d api\$"
}

t_upgrade_and_status_hand_over_to_install_sh() {
  printf '#!/usr/bin/env bash\nprintf "%%s\\n" "$*" >"$STUB_DIR/install-args"\n' >"$STATTER_HOME/install.sh"
  st upgrade --version 1.2.3 --no-backup
  assert_rc 0
  assert_eq "upgrade --dir $STATTER_HOME --version 1.2.3 --no-backup" "$(cat "$STUB_DIR/install-args")"
  st status
  assert_eq "status --dir $STATTER_HOME" "$(cat "$STUB_DIR/install-args")"
  st forget-admin-password --yes
  assert_eq "forget-admin-password --dir $STATTER_HOME --yes" "$(cat "$STUB_DIR/install-args")"
}

t_install_runs_the_installer_next_to_the_script() {
  printf '#!/usr/bin/env bash\nprintf "%%s\\n" "$*" >"$STUB_DIR/install-args"\n' >"$STATTER_HOME/install.sh"
  st install --dir "$SB/fresh" --domain example.com --dry-run
  assert_rc 0
  assert_eq "install --dir $SB/fresh --domain example.com --dry-run" "$(cat "$STUB_DIR/install-args")"
}

t_runner_refuses_an_ambient_statter_home() {
  run "$BASH" "$TESTS_DIR/run.sh" no-such-test-file
  assert_rc 2
  assert_contains "$ERR" "Refusing to run"
}

run_tests
