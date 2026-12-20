#!/usr/bin/env bash
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

before() { cp "$ENV_F" "$SB/env.before"; }
assert_env_unchanged() { cmp -s "$SB/env.before" "$ENV_F" || fail ".env changed: $(diff "$SB/env.before" "$ENV_F" | head -c 400)"; }

# A template from before the bundled MinIO was removed ships storage values; start from none.
blank_storage() {
  st config set AWS_S3_BUCKET "" AWS_ACCESS_KEY_ID "" AWS_SECRET_ACCESS_KEY "" AWS_ENDPOINT "" AWS_PUBLIC_ENDPOINT "" AWS_PUBLIC_FILE_BASE_URL "" --no-restart
  [ "$RC" = 0 ] || fail "could not blank the storage settings: $ERR"
  : >"$STUB_DIR/log"
}

t_set_on_aws_writes_the_variables_and_keeps_the_secret_out_of_argv() {
  with_stdin "wJalrXUtnFEMI/K7MDENG"
  st storage set --bucket statter-files --region eu-central-1 --endpoint none --access-key-id AKIAEXAMPLE --secret-key-stdin
  assert_rc 0
  assert_env AWS_S3_BUCKET statter-files
  assert_env AWS_REGION eu-central-1
  assert_env AWS_ENDPOINT ""
  assert_env AWS_PUBLIC_ENDPOINT ""
  assert_env AWS_FORCE_PATH_STYLE false
  assert_env AWS_ACCESS_KEY_ID AKIAEXAMPLE
  assert_env AWS_SECRET_ACCESS_KEY "wJalrXUtnFEMI/K7MDENG"
  assert_file_mode 600 "$ENV_F"
  assert_eq 1 "$(backup_count)"
  assert_not_contains "$(cat "$STUB_DIR/log")" "wJalrXUtnFEMI" "the secret reached a docker argument"
  assert_not_contains "$OUT$ERR" "wJalrXUtnFEMI"
  assert_log 'validate-env'
  assert_log ' up -d api$'
  assert_eq 1 "$(log_count ' up -d ')" "only the api is restarted"
  assert_contains "$OUT" "users/"
  assert_contains "$OUT" "workspaces/"
  assert_contains "$OUT" "CORS"
  assert_contains "$OUT" "http://localhost"
}

t_set_with_an_endpoint_defaults_to_path_style_and_the_same_public_endpoint() {
  with_stdin "secretvalue123"
  st storage set --bucket my.bucket --region auto --endpoint https://acct.r2.cloudflarestorage.com/ --access-key-id keyid --secret-key-stdin
  assert_rc 0
  assert_env AWS_ENDPOINT https://acct.r2.cloudflarestorage.com
  assert_env AWS_PUBLIC_ENDPOINT https://acct.r2.cloudflarestorage.com
  assert_env AWS_FORCE_PATH_STYLE true
  with_stdin "secretvalue123"
  st storage set --bucket my.bucket --endpoint https://s3.internal:9000 --public-endpoint https://files.example.com --path-style false --access-key-id keyid --secret-key-stdin
  assert_rc 0
  assert_env AWS_ENDPOINT https://s3.internal:9000
  assert_env AWS_PUBLIC_ENDPOINT https://files.example.com
  assert_env AWS_FORCE_PATH_STYLE false
}

t_public_file_url_is_written_shown_cleared_and_validated() {
  blank_storage
  with_stdin "secretvalue123"
  st storage set --bucket my-bucket --region auto --endpoint https://acct.r2.cloudflarestorage.com --public-file-url https://files.example.com/ --access-key-id keyid --secret-key-stdin
  assert_rc 0
  assert_env AWS_PUBLIC_FILE_BASE_URL https://files.example.com
  assert_env AWS_PUBLIC_ENDPOINT https://acct.r2.cloudflarestorage.com
  st storage status
  assert_contains "$OUT" "https://files.example.com"
  st storage set --bucket other-bucket
  assert_env AWS_PUBLIC_FILE_BASE_URL https://files.example.com
  st storage set --public-file-url none --bucket other-bucket
  assert_rc 0
  assert_env AWS_PUBLIC_FILE_BASE_URL ""
  before
  for u in "ftp://f.example.com" "files.example.com" "https://f.example.com/a b" "https://f.example.com/?x=1" "https://f.example.com/#x"; do
    st storage set --bucket other-bucket --public-file-url "$u"
    assert_rc 2 "file url [$u]"
  done
  assert_env_unchanged
  st storage set --bucket other-bucket --public-file-url https://files.example.com
  assert_rc 0
  st storage unset
  assert_rc 0
  assert_env AWS_S3_BUCKET ""
  assert_env AWS_PUBLIC_FILE_BASE_URL ""
}

t_values_not_passed_stay_and_the_secret_is_kept() {
  with_stdin "firstsecret"
  st storage set --bucket one-bucket --endpoint https://s3.example.com --access-key-id keyid --secret-key-stdin
  assert_rc 0
  st storage set --bucket two-bucket
  assert_rc 0
  assert_env AWS_S3_BUCKET two-bucket
  assert_env AWS_ENDPOINT https://s3.example.com
  assert_env AWS_ACCESS_KEY_ID keyid
  assert_env AWS_SECRET_ACCESS_KEY firstsecret
  st storage set --bucket two-bucket
  assert_contains "$OUT" "Nothing to change"
}

t_secret_on_the_command_line_is_refused() {
  before
  st storage set --bucket my-bucket --access-key-id k --secret-key hunter2
  assert_rc 2
  assert_contains "$ERR" "--secret-key-stdin"
  st storage set --bucket my-bucket --access-key-id k --secret-access-key hunter2
  assert_rc 2
  assert_env_unchanged
}

t_invalid_values_are_refused_and_nothing_is_written() {
  blank_storage
  before
  local backups_before
  backups_before="$(backup_count)"
  local base=(--access-key-id k)
  for b in "UPPER" "a" "-bad-" "has space" "bad_name" "x..y/z"; do
    with_stdin "s3cret"
    st storage set --bucket "$b" "${base[@]}" --secret-key-stdin
    assert_rc 2 "bucket [$b]"
  done
  for e in "ftp://x.example.com" "x.example.com" "https://x y.example.com" "https://"; do
    with_stdin "s3cret"
    st storage set --bucket my-bucket --endpoint "$e" "${base[@]}" --secret-key-stdin
    assert_rc 2 "endpoint [$e]"
  done
  with_stdin "s3cret"
  st storage set --bucket my-bucket --public-endpoint "not a url" "${base[@]}" --secret-key-stdin
  assert_rc 2
  with_stdin "s3cret"
  st storage set --bucket my-bucket --path-style yes "${base[@]}" --secret-key-stdin
  assert_rc 2
  with_stdin "s3cret"
  st storage set --bucket my-bucket --region "eu west" "${base[@]}" --secret-key-stdin
  assert_rc 2
  with_stdin 's3$cret'
  st storage set --bucket my-bucket "${base[@]}" --secret-key-stdin
  assert_rc 1 "a value docker compose would expand"
  st storage set --access-key-id k
  assert_rc 2 "the bucket is required"
  st storage set --bucket my-bucket --access-key-id k
  assert_rc 2 "the secret is required"
  assert_env_unchanged
  assert_eq "$backups_before" "$(backup_count)"
}

t_empty_stdin_is_a_usage_error() {
  before
  st storage set --bucket my-bucket --access-key-id k --secret-key-stdin
  assert_rc 2
  assert_env_unchanged
}

t_a_rejected_setting_restores_env_without_restarting() {
  before
  stub_rc cli-validate-env 1
  stub_err cli-validate-env "- AWS_S3_BUCKET is not usable"
  with_stdin "s3cretvalue"
  st storage set --bucket my-bucket --access-key-id k --secret-key-stdin
  assert_rc 1
  assert_contains "$ERR" "AWS_S3_BUCKET is not usable"
  assert_env_unchanged
  assert_no_log ' up -d '
  assert_not_contains "$OUT$ERR" "s3cretvalue"
}

t_dry_run_masks_and_writes_nothing() {
  before
  with_stdin "s3cretvalue"
  st storage set --bucket my-bucket --access-key-id keyid1 --secret-key-stdin --dry-run
  assert_rc 0
  assert_contains "$OUT" "AWS_S3_BUCKET"
  assert_not_contains "$OUT$ERR" "s3cretvalue"
  assert_not_contains "$OUT$ERR" "keyid1"
  assert_env_unchanged
  assert_eq "" "$(cat "$STUB_DIR/log")" "no docker call"
}

t_interactive_set_asks_one_by_one_with_a_hidden_secret() {
  with_tty my-bucket eu-west-1 none "" "" "" keyid2 "hiddenSecret1"
  st storage set
  assert_rc 0
  assert_env AWS_S3_BUCKET my-bucket
  assert_env AWS_REGION eu-west-1
  assert_env AWS_ENDPOINT ""
  assert_env AWS_ACCESS_KEY_ID keyid2
  assert_env AWS_SECRET_ACCESS_KEY hiddenSecret1
  assert_contains "$ERR" "Bucket name:"
  assert_contains "$ERR" "Secret access key"
  assert_not_contains "$OUT$ERR" "hiddenSecret1"
}

t_status_shows_state_without_secrets() {
  blank_storage
  st storage status
  assert_rc 0
  assert_contains "$OUT" "uploads:         disabled"
  with_stdin "topsecret99"
  st storage set --bucket my-bucket --endpoint https://s3.example.com --access-key-id AKIASECRETID --secret-key-stdin
  st storage status
  assert_rc 0
  assert_contains "$OUT" "uploads:         enabled"
  assert_contains "$OUT" "my-bucket"
  assert_contains "$OUT" "https://s3.example.com"
  assert_not_contains "$OUT$ERR" "topsecret99"
  assert_not_contains "$OUT$ERR" "AKIASECRETID"
}

t_unset_disables_uploads_and_can_forget_the_keys() {
  with_stdin "topsecret99"
  st storage set --bucket my-bucket --access-key-id keyid --secret-key-stdin
  : >"$STUB_DIR/log"
  st storage unset
  assert_rc 0
  assert_env AWS_S3_BUCKET ""
  assert_env AWS_ACCESS_KEY_ID keyid
  assert_env AWS_SECRET_ACCESS_KEY topsecret99
  assert_log ' up -d api$'
  st storage status
  assert_contains "$OUT" "uploads:         disabled"
  st storage unset --forget-keys
  assert_rc 0
  assert_env AWS_ACCESS_KEY_ID ""
  assert_env AWS_SECRET_ACCESS_KEY ""
}

t_stale_minio_settings_do_not_get_in_the_way() {
  st config set COMPOSE_PROFILES storage MINIO_ROOT_USER admin MINIO_ROOT_PASSWORD pw --allow-unknown --no-restart
  : >"$STUB_DIR/log"
  with_stdin "s3cretvalue"
  st storage set --bucket my-bucket --access-key-id k --secret-key-stdin
  assert_rc 0
  assert_eq 1 "$(log_count ' up -d ')"
  assert_log ' up -d api$'
  assert_no_log 'minio'
}

t_help_lists_the_command() {
  st help
  assert_contains "$OUT" "storage set|status|unset"
  st help storage
  assert_rc 0
  assert_contains "$OUT" "--secret-key-stdin"
  st storage frobnicate
  assert_rc 2
}

run_tests
