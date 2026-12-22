#!/usr/bin/env bash
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

before() { cp "$ENV_F" "$SB/env.before"; }
assert_env_unchanged() { cmp -s "$SB/env.before" "$ENV_F" || fail ".env changed: $(diff "$SB/env.before" "$ENV_F" | head -c 400)"; }

t_list_masks_secrets() {
  st config list
  assert_rc 0
  assert_contains "$OUT" "APP_DOMAIN=localhost"
  assert_contains "$OUT" "JWT_SECRET=********"
  assert_contains "$OUT" "POSTGRES_PASSWORD=********"
  assert_contains "$OUT" "STATUS_DOMAIN=status.localhost"
  assert_not_contains "$OUT" "$(env_value JWT_SECRET)"
  assert_not_contains "$OUT" "$(env_value MONITOR_SECRETS_KEY)"
  assert_contains "$OUT" "SMTP_PASSWORD=" "an empty secret is shown as empty"
  assert_not_contains "$OUT" "SMTP_PASSWORD=********"
}

t_get_masks_until_reveal() {
  st config get JWT_SECRET
  assert_eq "********" "$OUT"
  st config get JWT_SECRET --reveal
  assert_eq "$(env_value JWT_SECRET)" "$OUT"
  st config get APP_DOMAIN
  assert_eq "localhost" "$OUT"
  st config get NOT_THERE
  assert_rc 1
}

t_set_writes_backs_up_and_restarts_only_api() {
  before
  st config set MAIL_FROM_EMAIL ops@example.com
  assert_rc 0
  assert_env MAIL_FROM_EMAIL ops@example.com
  assert_file_mode 600 "$ENV_F"
  assert_eq 1 "$(backup_count)"
  assert_file_mode 600 "$STATTER_HOME/$(backups)"
  cmp -s "$SB/env.before" "$STATTER_HOME/$(backups)" || fail "the backup is not the previous .env"
  assert_log 'run --rm -T --no-deps api node apps/api/dist/cli.js validate-env'
  assert_log ' up -d api$'
  assert_no_log ' up -d .*(caddy|web|status|scheduler)'
}

t_set_accepts_key_equals_value_and_several_pairs() {
  st config set MAIL_FROM_EMAIL=ops@example.com WORKER_CONCURRENCY 20 REGISTRATION_OPEN=true
  assert_rc 0
  assert_env MAIL_FROM_EMAIL ops@example.com
  assert_env WORKER_CONCURRENCY 20
  assert_env REGISTRATION_OPEN true
  assert_eq 1 "$(backup_count)" "one backup per command"
  assert_log ' up -d api worker scheduler$'
}

t_unknown_key_gets_a_suggestion() {
  before
  st config set SMTP_HOSTT smtp.example.com
  assert_rc 1
  assert_contains "$ERR" "unknown key SMTP_HOSTT"
  assert_contains "$ERR" "Did you mean SMTP_HOST?"
  assert_env_unchanged
  assert_eq 0 "$(backup_count)"
  st config set SMTP_REQUIRE_TLS false
  assert_rc 0 "keys that only the compose file mentions are known"
  st config set TOTALLY_CUSTOM x
  assert_rc 1
  st config set TOTALLY_CUSTOM x --allow-unknown
  assert_rc 0
  assert_env TOTALLY_CUSTOM x
}

t_commented_template_keys_are_known() {
  st config set RETENTION_HISTORY_DAYS 90
  assert_rc 0
  assert_env RETENTION_HISTORY_DAYS 90
  assert_log ' up -d api scheduler$'
}

t_invalid_names_and_values_are_rejected() {
  before
  st config set lowercase x
  assert_rc 2
  st config set MAIL_FROM_EMAIL "$(printf 'a@example.com\nJWT_SECRET=evil')"
  assert_rc 1
  assert_contains "$ERR" "line break"
  st config set MAIL_FROM_EMAIL "$(printf 'a@example.com\rX=1')"
  assert_rc 1
  st config set SMTP_PASSWORD 'pa$word'
  assert_rc 1
  assert_contains "$ERR" '"$"'
  st config set SMTP_PASSWORD 'pa #word'
  assert_rc 1
  st config set MAIL_FROM_EMAIL
  assert_rc 2
  assert_env_unchanged
  assert_eq 0 "$(backup_count)"
}

t_dry_run_changes_nothing_and_masks() {
  before
  st config set SMTP_PASSWORD topsecretvalue MAIL_FROM_EMAIL ops@example.com --dry-run
  assert_rc 0
  assert_contains "$OUT" "[dry-run]"
  assert_contains "$OUT" "MAIL_FROM_EMAIL"
  assert_contains "$OUT" "********"
  assert_not_contains "$OUT" "topsecretvalue"
  assert_not_contains "$ERR" "topsecretvalue"
  assert_env_unchanged
  assert_eq 0 "$(backup_count)"
  assert_eq "" "$(cat "$STUB_DIR/log")" "docker must not be called"
}

t_value_from_stdin_stays_out_of_argv() {
  with_stdin "hunter2-from-stdin"
  st config set --stdin SMTP_PASSWORD
  assert_rc 0
  assert_env SMTP_PASSWORD hunter2-from-stdin
  assert_not_contains "$(cat "$STUB_DIR/log")" "hunter2-from-stdin"
  assert_not_contains "$OUT$ERR" "hunter2-from-stdin"
  st config set --stdin SMTP_PASSWORD
  assert_rc 2 "an empty stdin is a usage error"
}

t_database_passwords_need_force() {
  before
  st config set POSTGRES_PASSWORD newvalue
  assert_rc 1
  assert_contains "$ERR" "--force"
  st config set POSTGRES_DB other --yes
  assert_rc 1 "--yes does not replace --force"
  st config set REDIS_PASSWORD newvalue
  assert_rc 1
  st config set POSTGRES_USER other
  assert_rc 1
  assert_env_unchanged
  st config set POSTGRES_PASSWORD newvalue --force
  assert_rc 0
  assert_env POSTGRES_PASSWORD newvalue
}

t_key_secrets_need_confirmation() {
  before
  st config set JWT_SECRET "$(printf 'x%.0s' $(seq 1 40))"
  assert_rc 1
  assert_contains "$ERR" "--yes"
  assert_env_unchanged
  st config set INTERNAL_API_KEY "$(printf 'y%.0s' $(seq 1 40))" --yes
  assert_rc 0
  assert_contains "$ERR" "changing INTERNAL_API_KEY"
  assert_env INTERNAL_API_KEY "$(printf 'y%.0s' $(seq 1 40))"
  st config set MONITOR_SECRETS_KEY abc --yes --dry-run
  assert_rc 0
  assert_contains "$ERR" "unreadable"
}

t_terminal_confirmation_is_honoured() {
  before
  with_tty n
  st config set MONITOR_SECRETS_KEY abcd
  assert_rc 1
  assert_env_unchanged
  : >"$SB/tty"; printf 'y\n' >"$SB/tty"
  st config set MONITOR_SECRETS_KEY abcd
  assert_rc 0
  assert_env MONITOR_SECRETS_KEY abcd
}

t_backups_rotate_to_ten() {
  local i
  for i in $(seq 1 13); do
    st config set WORKER_CONCURRENCY "$i" --no-restart
    assert_rc 0
  done
  assert_eq 10 "$(backup_count)"
  for f in $(backups); do assert_file_mode 600 "$STATTER_HOME/$f"; done
  assert_env WORKER_CONCURRENCY 13
  newest="$(backups | sort | tail -n 1)"
  assert_eq 12 "$(grep '^WORKER_CONCURRENCY=' "$STATTER_HOME/$newest" | cut -d= -f2)"
}

t_restart_map() {
  st config set MAIL_DRIVER smtp
  assert_log ' up -d api$'
  : >"$STUB_DIR/log"
  st config set APP_DOMAIN statter.example.com
  assert_log ' up -d caddy api web status$'
  : >"$STUB_DIR/log"
  st config set HTTP_PORT 8080
  assert_log ' up -d caddy api web status$'
  : >"$STUB_DIR/log"
  st config set WORKER_REGION us
  assert_log ' up -d worker scheduler$'
  : >"$STUB_DIR/log"
  st config set AWS_S3_BUCKET my-bucket
  assert_log ' up -d api$'
  : >"$STUB_DIR/log"
  st config set GITHUB_CLIENT_ID abc
  assert_log ' up -d api$'
  : >"$STUB_DIR/log"
  # An .env left by a version that shipped MinIO must not make the restart name a service that is gone.
  st config set COMPOSE_PROFILES storage MINIO_ROOT_USER admin --allow-unknown
  : >"$STUB_DIR/log"
  st config set MINIO_ROOT_USER admin3 --allow-unknown
  assert_log ' up -d api$'
  assert_no_log 'minio'
}

t_rejected_settings_are_rolled_back() {
  before
  stub_rc cli-validate-env 1
  stub_err cli-validate-env "- SMTP_HOST must be set when MAIL_DRIVER=smtp"
  st config set MAIL_DRIVER smtp
  assert_rc 1
  assert_contains "$ERR" "- SMTP_HOST must be set"
  assert_contains "$ERR" "restored"
  assert_env_unchanged
  assert_file_mode 600 "$ENV_F"
  assert_no_log ' up -d'
}

t_no_restart_prints_the_command() {
  st config set MAIL_FROM_EMAIL ops@example.com --no-restart
  assert_rc 0
  assert_no_log ' up -d'
  assert_contains "$OUT" "up -d api"
  assert_env MAIL_FROM_EMAIL ops@example.com
}

t_without_docker_settings_are_saved_unvalidated() {
  stub_rc version 1
  st config set MAIL_FROM_EMAIL ops@example.com
  assert_rc 0
  assert_env MAIL_FROM_EMAIL ops@example.com
  assert_contains "$OUT" "Docker is not available"
  assert_no_log ' up -d'
}

t_unset_removes_and_ignores_missing() {
  st config set GITHUB_CLIENT_ID abc --no-restart
  st config unset GITHUB_CLIENT_ID
  assert_rc 0
  assert_eq "" "$(grep '^GITHUB_CLIENT_ID=' "$ENV_F" || true)"
  st config unset GITHUB_CLIENT_ID
  assert_rc 0
  assert_contains "$OUT" "Nothing to change"
  st config unset POSTGRES_PASSWORD
  assert_rc 1
}

t_unchanged_value_is_a_noop() {
  st config set APP_DOMAIN localhost
  assert_rc 0
  assert_contains "$OUT" "Nothing to change"
  assert_eq 0 "$(backup_count)"
}

t_bootstrap_password_is_masked() {
  st config set BOOTSTRAP_ADMIN_PASSWORD longpassword123 --no-restart
  st config list
  assert_contains "$OUT" "BOOTSTRAP_ADMIN_PASSWORD=********"
  st config set BOOTSTRAP_ADMIN_PASSWORD other123456 --no-restart
  assert_not_contains "$OUT$ERR" "longpassword123"
}

run_tests
