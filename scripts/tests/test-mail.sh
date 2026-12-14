#!/usr/bin/env bash
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

before() { cp "$ENV_F" "$SB/env.before"; }
assert_env_unchanged() { cmp -s "$SB/env.before" "$ENV_F" || fail ".env changed: $(diff "$SB/env.before" "$ENV_F" | head -c 400)"; }

smtp_flags() { printf '%s\n' --provider smtp --from statter@example.com --host smtp.example.com --user mailer@example.com --test-to me@example.com; }

t_smtp_on_465_uses_implicit_tls_and_keeps_the_password_out_of_argv() {
  with_stdin "S3cretMailPw"
  st mail setup $(smtp_flags) --port 465 --password-stdin
  assert_rc 0
  assert_env MAIL_DRIVER smtp
  assert_env MAIL_FROM_EMAIL statter@example.com
  assert_env SMTP_HOST smtp.example.com
  assert_env SMTP_PORT 465
  assert_env SMTP_SECURE true
  assert_env SMTP_USER mailer@example.com
  assert_env SMTP_PASSWORD S3cretMailPw
  assert_file_mode 600 "$ENV_F"
  assert_eq 1 "$(backup_count)" "one backup"
  assert_not_contains "$(cat "$STUB_DIR/log")" "S3cretMailPw" "the password reached a docker argument"
  assert_not_contains "$OUT$ERR" "S3cretMailPw"
  assert_log 'validate-env'
  assert_log ' up -d api$'
  assert_log 'cli.js send-test-mail --to me@example.com'
  assert_contains "$OUT" "sent to me@example.com"
  assert_contains "$OUT" "To undo"
}

t_port_587_means_starttls() {
  with_stdin "pw12345678"
  st mail setup $(smtp_flags) --port 587 --password-stdin
  assert_rc 0
  assert_env SMTP_SECURE false
  with_stdin "pw12345678"
  st mail setup $(smtp_flags) --port 2525 --secure true --password-stdin
  assert_rc 0
  assert_env SMTP_SECURE true "an explicit --secure wins"
}

t_password_can_come_from_the_environment_but_not_an_argument() {
  EXTRA_ENV+=(STATTER_SMTP_PASSWORD=EnvPassword99)
  st mail setup $(smtp_flags) --port 587
  assert_rc 0
  assert_env SMTP_PASSWORD EnvPassword99
  st mail setup $(smtp_flags) --password hunter2
  assert_rc 2
  assert_contains "$ERR" "--password-stdin"
}

t_failed_test_without_a_terminal_restores_env() {
  before
  stub_rc cli-send-test-mail 1
  stub_err cli-send-test-mail "Failed to send: ECONNREFUSED"
  with_stdin "pw12345678"
  st mail setup $(smtp_flags) --port 465 --password-stdin
  assert_rc 1
  assert_contains "$ERR" "ECONNREFUSED"
  assert_contains "$OUT" "Restored"
  assert_env_unchanged
  assert_eq 2 "$(log_count ' up -d api$')" "api restarted with the new settings, then with the old"
}

t_keep_on_failure_keeps_the_settings() {
  stub_rc cli-send-test-mail 1
  with_stdin "pw12345678"
  st mail setup $(smtp_flags) --port 465 --password-stdin --keep-on-failure
  assert_rc 1 "the test still failed"
  assert_env MAIL_DRIVER smtp
  assert_env SMTP_HOST smtp.example.com
  assert_eq 1 "$(log_count ' up -d api$')"
  assert_contains "$ERR" "keeping the settings"
}

t_terminal_decides_after_a_failed_test() {
  stub_rc cli-send-test-mail 1
  before
  with_tty ""
  with_stdin "pw12345678"
  st mail setup $(smtp_flags) --port 465 --password-stdin
  assert_rc 1
  assert_contains "$ERR" "Keep these settings anyway?"
  assert_env_unchanged "the default answer is no"
  with_tty y
  with_stdin "pw12345678"
  st mail setup $(smtp_flags) --port 465 --password-stdin
  assert_env MAIL_DRIVER smtp "answering y keeps them"
}

t_interactive_setup_asks_one_by_one() {
  with_tty smtp statter@example.com smtp.example.com 587 mailer@example.com false "hunter2pass" me@example.com
  st mail setup
  assert_rc 0
  assert_env MAIL_DRIVER smtp
  assert_env MAIL_FROM_EMAIL statter@example.com
  assert_env SMTP_HOST smtp.example.com
  assert_env SMTP_USER mailer@example.com
  assert_env SMTP_PASSWORD hunter2pass
  assert_contains "$ERR" "SMTP host:"
  assert_not_contains "$OUT$ERR" "hunter2pass"
  assert_log 'send-test-mail --to me@example.com'
}

t_defaults_come_from_the_current_env() {
  st config set SMTP_HOST smtp.old.example.com MAIL_FROM_EMAIL old@example.com --no-restart
  with_tty smtp "" "" "" "" "" "" me@example.com
  st mail setup
  assert_rc 0
  assert_env SMTP_HOST smtp.old.example.com
  assert_env MAIL_FROM_EMAIL old@example.com
}

t_resend_takes_the_key_from_stdin() {
  with_stdin "re_abcdef123456"
  st mail setup --provider resend --from hello@example.com --api-key-stdin --test-to me@example.com
  assert_rc 0
  assert_env MAIL_DRIVER resend
  assert_env RESEND_API_KEY re_abcdef123456
  assert_not_contains "$(cat "$STUB_DIR/log")" "re_abcdef123456"
  st mail setup --provider resend --from hello@example.com --api-key re_x
  assert_rc 2
}

t_log_driver_sends_nothing() {
  stub_rc cli-send-test-mail 3
  stub_out cli-send-test-mail "MAIL_DRIVER=log does not deliver mail"
  st mail setup --provider log --test-to me@example.com
  assert_rc 0 "exit 3 of the test is not a failure for the log driver"
  assert_env MAIL_DRIVER log
  assert_contains "$OUT" "nothing was sent"
}

t_no_require_tls() {
  with_stdin "pw12345678"
  st mail setup $(smtp_flags) --password-stdin --no-require-tls
  assert_rc 0
  assert_env SMTP_REQUIRE_TLS false
  grep -q 'SMTP_REQUIRE_TLS: ${SMTP_REQUIRE_TLS:-true}' "$STATTER_HOME/docker-compose.yml" || fail "the compose file does not pass SMTP_REQUIRE_TLS"
}

t_rejected_settings_are_rolled_back() {
  before
  stub_rc cli-validate-env 1
  stub_err cli-validate-env "- SMTP_HOST is not a hostname"
  with_stdin "pw12345678"
  st mail setup $(smtp_flags) --password-stdin
  assert_rc 1
  assert_contains "$ERR" "- SMTP_HOST is not a hostname"
  assert_env_unchanged
  assert_no_log ' up -d'
  assert_no_log 'send-test-mail'
}

t_dry_run_changes_nothing() {
  before
  with_stdin "pw12345678"
  st mail setup $(smtp_flags) --password-stdin --dry-run
  assert_rc 0
  assert_contains "$OUT" "[dry-run]"
  assert_not_contains "$OUT" "pw12345678"
  assert_env_unchanged
  assert_eq "" "$(cat "$STUB_DIR/log")"
  assert_eq 0 "$(backup_count)"
}

t_the_template_sender_is_not_accepted_silently() {
  st mail setup --provider smtp --host smtp.example.com
  assert_rc 2
  assert_contains "$ERR" "sender address"
}

t_usage_errors() {
  st mail setup
  assert_rc 2 "no provider and no terminal"
  st mail setup --provider smtp --from statter@example.com
  assert_rc 2
  assert_contains "$ERR" "--host"
  st mail setup --provider smtp --from nope --host smtp.example.com
  assert_rc 2
  st mail setup --provider smtp --from a@example.com --host smtp.example.com --port 99999
  assert_rc 2
  st mail setup --provider smtp --from a@example.com --host smtp.example.com --user u
  assert_rc 2 "a user without a password"
  st mail setup --provider carrier-pigeon
  assert_rc 2
  with_stdin "x"
  st mail setup --provider smtp --password-stdin --api-key-stdin
  assert_rc 2
}

t_no_restart_skips_the_test() {
  with_stdin "pw12345678"
  st mail setup $(smtp_flags) --password-stdin --no-restart
  assert_rc 0
  assert_env MAIL_DRIVER smtp
  assert_no_log ' up -d'
  assert_no_log 'send-test-mail'
  assert_contains "$OUT" "up -d api"
}

t_without_docker_settings_are_only_saved() {
  stub_rc version 1
  with_stdin "pw12345678"
  st mail setup $(smtp_flags) --password-stdin
  assert_rc 0
  assert_env MAIL_DRIVER smtp
  assert_contains "$OUT" "Docker is not available"
}

t_status_asks_the_api() {
  stub_out cli-mail-status "driver=smtp"
  st mail status
  assert_rc 0
  assert_contains "$OUT" "driver=smtp"
  assert_log 'cli.js mail-status'
}

t_status_without_docker_reads_env_without_secrets() {
  st config set MAIL_DRIVER smtp SMTP_HOST smtp.example.com SMTP_PASSWORD never-print-me MAIL_FROM_EMAIL a@example.com --no-restart
  stub_rc version 1
  st mail status
  assert_rc 0
  assert_contains "$OUT" "driver=smtp"
  assert_contains "$OUT" "smtp_host=smtp.example.com"
  assert_contains "$OUT" "configured=true"
  assert_not_contains "$OUT$ERR" "never-print-me"
}

t_mail_test_sends_to_the_given_address() {
  st mail test someone@example.com
  assert_rc 0
  assert_log 'cli.js send-test-mail --to someone@example.com'
  stub_rc cli-send-test-mail 1
  st mail test someone@example.com
  assert_rc 1
  stub_rc cli-send-test-mail 3
  st mail test someone@example.com
  assert_rc 3
  st mail test not-an-email
  assert_rc 2
  st mail test
  assert_rc 2
}

t_running_api_is_used_via_exec_otherwise_run() {
  st mail test a@example.com
  assert_log 'exec -T api node apps/api/dist/cli.js send-test-mail'
  : >"$STUB_DIR/log"
  : >"$STUB_DIR/out.ps"
  st mail test a@example.com
  assert_log 'run --rm -T api node apps/api/dist/cli.js send-test-mail'
}

run_tests
