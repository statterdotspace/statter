#!/usr/bin/env bash
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

KEY="LIC-0123456789abcdef-SECRET"

t_activate_sends_the_key_only_on_stdin() {
  stub_out cli-activate-license "edition=enterprise state=active expires_at=2027-01-01"
  with_stdin "$KEY"
  st license activate
  assert_rc 0
  assert_contains "$OUT" "edition=enterprise"
  assert_log 'cli.js activate-license --key-stdin'
  assert_not_contains "$(cat "$STUB_DIR/log")" "$KEY" "the key reached an argument"
  assert_log "STDIN cli-activate-license len=${#KEY} sha=$(sha256_str "$KEY")"
  assert_not_contains "$OUT$ERR" "$KEY"
}

t_activate_without_a_key_is_an_error() {
  st license activate
  assert_rc 2
  assert_contains "$ERR" "no license key"
  assert_no_log 'activate-license'
  st license activate --key "$KEY"
  assert_rc 2
  assert_no_log "$KEY"
}

t_activate_from_the_terminal() {
  with_tty "$KEY"
  st license activate
  assert_rc 0
  assert_log "STDIN cli-activate-license len=${#KEY} sha=$(sha256_str "$KEY")"
  assert_not_contains "$OUT$ERR" "$KEY"
}

t_activate_failure_codes_pass_through() {
  stub_rc cli-activate-license 3
  with_stdin "$KEY"
  st license activate
  assert_rc 3
  stub_rc cli-activate-license 1
  stub_err cli-activate-license "License server refused or was unreachable: 403"
  with_stdin "$KEY"
  st license activate
  assert_rc 1
  assert_contains "$ERR" "refused"
}

t_activate_dry_run_calls_nothing() {
  with_stdin "$KEY"
  st license activate --dry-run
  assert_rc 0
  assert_eq "" "$(cat "$STUB_DIR/log")"
  assert_not_contains "$OUT" "$KEY"
}

t_status_and_deactivate() {
  stub_out cli-license-status "edition=community"
  st license status
  assert_rc 0
  assert_contains "$OUT" "edition=community"
  st license deactivate
  assert_rc 1 "needs confirmation"
  assert_no_log 'deactivate-license'
  st license deactivate --yes
  assert_rc 0
  assert_log 'cli.js deactivate-license'
  st license
  assert_rc 2
}

t_admin_list() {
  printf 'me@example.com\towner\ttrue\n' >"$STUB_DIR/out.cli-list-admins"
  st admin list
  assert_rc 0
  assert_contains "$OUT" "me@example.com"
}

t_reset_password_shows_the_generated_one_once_in_a_frame() {
  stub_out cli-reset-admin-password "PASSWORD=Gen3ratedPassw0rd"
  st admin reset-password me@example.com
  assert_rc 0
  assert_log 'cli.js reset-admin-password --email me@example.com'
  assert_contains "$OUT" "Gen3ratedPassw0rd"
  assert_contains "$OUT" "┌"
  assert_contains "$OUT" "password:  Gen3ratedPassw0rd"
  assert_not_contains "$OUT" "PASSWORD=" "the raw line must not be echoed"
  assert_eq 1 "$(printf '%s\n' "$OUT" | grep -c Gen3ratedPassw0rd)" "shown exactly once"
  assert_contains "$OUT" "stay valid until they expire"
  assert_not_contains "$(cat "$STUB_DIR/log")" "Gen3ratedPassw0rd"
}

t_reset_password_from_stdin() {
  with_stdin "my-chosen-password-1"
  st admin reset-password me@example.com --password-stdin
  assert_rc 0
  assert_log 'cli.js reset-admin-password --email me@example.com --password-stdin'
  assert_not_contains "$(cat "$STUB_DIR/log")" "my-chosen-password-1"
  assert_log "STDIN cli-reset-admin-password len=20 sha=$(sha256_str my-chosen-password-1)"
  assert_not_contains "$OUT$ERR" "my-chosen-password-1"
  assert_not_contains "$OUT" "┌"
}

t_reset_password_errors() {
  stub_rc cli-reset-admin-password 4
  st admin reset-password nobody@example.com
  assert_rc 4
  assert_contains "$ERR" "no user"
  st admin reset-password not-an-email
  assert_rc 2
  st admin reset-password
  assert_rc 2
  st admin reset-password me@example.com --password hunter2
  assert_rc 2
  st admin reset-password me@example.com --password-stdin
  assert_rc 2 "empty stdin"
  st admin nonsense
  assert_rc 2
}

t_commands_need_docker() {
  stub_rc version 1
  st license status
  assert_rc 1
  assert_contains "$ERR" "Docker"
  st admin list
  assert_rc 1
}

run_tests
