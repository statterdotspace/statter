#!/usr/bin/env bash
# The Advanced install settings: ports, storage, workers, an external database / Redis. Flags and
# environment (--yes), the screens (STATTER_TTY), and what reaches .env, the screen and argv.
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

lib_fn() { # <code>: runs with the functions of install.sh loaded (main is not called)
  make_lib
  printf '. "%s"\nset +e +u\ntrap - EXIT\n%s\n' "$SB/install-lib.sh" "$1" >"$SB/fn.sh"
  run "$BASH" "$SB/fn.sh"
}

env_of() { grep -E "^$2=" "$1" | tail -n 1 | cut -d= -f2-; }
has_key() { grep -Eq "^$2=" "$1"; }

PG_PW='Pa%40ss-w0rd-xyz'
PG_PW_DECODED='Pa@ss-w0rd-xyz'
PG_URL="postgres://statter:${PG_PW}@db.example.com:5432/statter?sslmode=verify-full"
REDIS_PW='Redis-pw-123456'
REDIS_URL_OK="rediss://default:${REDIS_PW}@cache.example.com:6380"
S3_SECRET='S3cr3tValue+/xyz'

# Every external command the installer may run logs its argv: a secret there would show in `ps`.
argv_spy() {
  local c real
  mkdir -p "$SB/spy"
  for c in grep sed awk tr cut head tail mktemp chmod mv cp cat openssl fold wc date id uname sort \
    find mkdir rm ls stty tput sleep dirname basename cmp env tee touch ln readlink stat sh; do
    real="$(PATH=/usr/bin:/bin command -v "$c")" || continue
    printf '#!/bin/sh\nprintf "%%s\\n" "%s $*" >>"%s"\nexec "%s" "$@"\n' "$c" "$SB/argv.log" "$real" >"$SB/spy/$c"
    chmod +x "$SB/spy/$c"
  done
  EXTRA_ENV+=(PATH="$SB/spy:$SB/stubs:/usr/bin:/bin")
}

assert_no_secret_in_argv() {
  local s
  for s in "$PG_PW" "$PG_PW_DECODED" "$REDIS_PW" "$S3_SECRET"; do
    if grep -qF -- "$s" "$SB/argv.log" "$STUB_DIR/log" 2>/dev/null; then
      fail "a secret was passed as a command argument: $(grep -F -- "$s" "$SB/argv.log" "$STUB_DIR/log" | head -n 3)"
    fi
  done
}

# ---- URL rules ------------------------------------------------------------------------------------

t_database_url_validation() {
  lib_fn '
ok() { tui_valid_database_url "$1" && echo "OK [$1] host=$URL_HOST port=$URL_PORT" || echo "NO [$1] $TUI_VALID_ERR"; }
ok "postgres://statter:p%40ss%3Aw%2Frd@db.example.com:5432/statter?sslmode=verify-full"
ok "postgresql://app:secret-1@10.0.0.5/statter"
ok "postgres://u:pw@host.docker.internal:55432/statter"
ok "postgres://u:pw@[2001:db8::1]:5432/statter"
ok "postgres://u:p@ss@db:5432/statter"
ok "postgres://u:pa/ss@db:5432/statter"
ok "postgres://u:p%zz@db/statter"
ok "postgres://u:pw@localhost:5432/statter"
ok "postgres://u:pw@127.0.0.1/statter"
ok "postgres://u:pw@[::1]/statter"
ok "postgres://u:pw@db:99999/statter"
ok "postgres://u:pw@db:5432"
ok "postgres://u@db/statter"
ok "mysql://u:pw@db/statter"
ok "postgres://u:pa\$\$w@db/statter"
ok "postgres://u:pw@db/statter?sslmode=bogus"
ok "postgres://u:p w@db/statter"'
  assert_rc 0
  assert_contains "$OUT" "OK [postgres://statter:p%40ss%3Aw%2Frd@db.example.com:5432/statter?sslmode=verify-full] host=db.example.com port=5432"
  assert_contains "$OUT" "OK [postgresql://app:secret-1@10.0.0.5/statter] host=10.0.0.5 port="
  assert_contains "$OUT" "OK [postgres://u:pw@host.docker.internal:55432/statter]"
  assert_contains "$OUT" "OK [postgres://u:pw@[2001:db8::1]:5432/statter] host=[2001:db8::1] port=5432"
  assert_contains "$OUT" "NO [postgres://u:p@ss@db:5432/statter] Not usable: an \"@\" in the user name or password must be written as %40."
  assert_contains "$OUT" "NO [postgres://u:pa/ss@db:5432/statter] Not usable: the password seems to contain \"/\""
  assert_contains "$OUT" "NO [postgres://u:p%zz@db/statter] Not usable: a \"%\""
  assert_contains "$OUT" "NO [postgres://u:pw@localhost:5432/statter] Not usable: points at localhost"
  assert_contains "$OUT" "host.docker.internal for a server on this machine"
  assert_contains "$OUT" "NO [postgres://u:pw@127.0.0.1/statter] Not usable: points at 127.0.0.1"
  assert_contains "$OUT" "NO [postgres://u:pw@[::1]/statter]"
  assert_contains "$OUT" "NO [postgres://u:pw@db:99999/statter] Not usable: the port"
  assert_contains "$OUT" "NO [postgres://u:pw@db:5432] The URL needs the database name"
  assert_contains "$OUT" "NO [postgres://u@db/statter] The URL needs a password"
  assert_contains "$OUT" "NO [mysql://u:pw@db/statter] Not usable: must start with postgres:// or postgresql://"
  assert_contains "$OUT" 'Not usable: contains "$"'
  assert_contains "$OUT" "NO [postgres://u:pw@db/statter?sslmode=bogus] sslmode must be"
  assert_contains "$OUT" "NO [postgres://u:p w@db/statter] Not usable: contains a space"
}

t_redis_url_validation() {
  lib_fn '
ok() { tui_valid_redis_url "$1" && echo "OK [$1] $URL_SCHEME $URL_HOST $URL_PORT" || echo "NO [$1] $TUI_VALID_ERR"; }
ok "redis://:pw@cache:6379"
ok "rediss://default:Zk3%23q%40x@cache.example.com:6380/0"
ok "redis://cache"
ok "redis://localhost:6379"
ok "redis://cache:6379/abc"
ok "http://cache:6379"'
  assert_rc 0
  assert_contains "$OUT" "OK [redis://:pw@cache:6379] redis cache 6379"
  assert_contains "$OUT" "OK [rediss://default:Zk3%23q%40x@cache.example.com:6380/0] rediss cache.example.com 6380"
  assert_contains "$OUT" "OK [redis://cache] redis cache "
  assert_contains "$OUT" "NO [redis://localhost:6379] Not usable: points at localhost"
  assert_contains "$OUT" "NO [redis://cache:6379/abc] After the host only a database number"
  assert_contains "$OUT" "NO [http://cache:6379] Not usable: must start with redis:// or rediss://"
}

t_url_helpers_decode_and_mask() {
  lib_fn '
echo "D=$(statter_url_decode "p%40ss%2Fw0rd%5C%25x")"
echo "P=$(url_password "postgres://u:a%40b@db/x")"
echo "M1=$(tui_mask url "postgres://statter:hunter2@db:5432/statter")"
echo "M2=$(tui_mask url "postgres://statter:hunt")"
echo "M3=$(tui_mask url "redis://cache:6379")"
echo "M4=$(tui_mask secret "abc")"'
  assert_rc 0
  assert_contains "$OUT" 'D=p@ss/w0rd\%x'
  assert_contains "$OUT" "P=a%40b"
  assert_contains "$OUT" "M1=postgres://statter:*******@db:5432/statter"
  assert_contains "$OUT" "M2=postgres://statter:****"
  # Without an "@" the text after the ":" may be a password being typed: it stays hidden.
  assert_contains "$OUT" "M3=redis://cache:****"
  assert_contains "$OUT" "M4=***"
}

t_storage_rules_match_the_statter_command() {
  lib_fn '
. "'"$SCRIPTS_DIR"'/lib/cli-storage.sh"
# One rule for both since it lives in selfhosted-common.sh; what it accepts:
for b in statter-files a.b-c abc; do statter_valid_bucket "$b" || echo "bucket refused: [$b]"; done
for b in ab A_b "x y" -abc abc- "$(printf "a%.0s" $(seq 1 64))"; do statter_valid_bucket "$b" && echo "bucket accepted: [$b]"; done
for u in https://s3.example.com http://minio:9000 "ftp://x" "https:// x" "https://x.com/a b"; do
  r1=0; r2=0; tui_valid_http_url "$u" || r1=1; statter_valid_url "$u" || r2=1
  [ "$r1" = "$r2" ] || echo "url differs: [$u] $r1 $r2"
done
echo done'
  assert_rc 0
  assert_eq "done" "$OUT"
}

t_compose_version_rule() {
  lib_fn 'for v in 2.20.2 2.20.10 2.21.0 2.39.1-desktop.1 3.0.0 2.20.1 2.19.9 1.29.2 stub; do compose_version_ok "$v" && echo "ok $v" || echo "old $v"; done'
  assert_rc 0
  assert_eq "ok 2.20.2
ok 2.20.10
ok 2.21.0
ok 2.39.1-desktop.1
ok 3.0.0
old 2.20.1
old 2.19.9
old 1.29.2
ok stub" "$OUT"
}

t_compose_file_has_profiles_and_optional_dependencies() {
  local f="$REPO_ROOT/infra/docker/docker-compose.selfhosted.yml" block
  block="$(awk '/^  database:/,/^  redis:/' "$f")"
  assert_contains "$block" "profiles: [bundled-db]"
  block="$(awk '/^  redis:/,/^  api:/' "$f")"
  assert_contains "$block" "profiles: [bundled-redis]"
  block="$(awk '/^  api:/,/^  scheduler:/' "$f")"
  assert_eq 2 "$(printf '%s\n' "$block" | grep -cE '^ +required: false')" "both optional dependencies of the api"
  assert_contains "$block" 'REDIS_URL: ${REDIS_URL:-redis://:${REDIS_PASSWORD:-}@redis:6379}'
  assert_contains "$(cat "$f")" 'DATABASE_URL: ${DATABASE_URL:-postgres://'
  if grep -Eq 'DB_HOST|DB_PASSWORD|REDIS_HOST' "$f"; then fail "the old DB_*/REDIS_HOST variables are still in the compose file"; fi
}

# ---- --yes: flags and environment ------------------------------------------------------------------

t_yes_with_external_services_writes_urls_and_no_bundled_secrets() {
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1 "STATTER_DATABASE_URL=$PG_URL" "STATTER_REDIS_URL=$REDIS_URL_OK")
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/e1"
  assert_rc 0
  assert_eq "$PG_URL" "$(env_of "$SB/e1/.env" DATABASE_URL)"
  assert_eq "$REDIS_URL_OK" "$(env_of "$SB/e1/.env" REDIS_URL)"
  has_key "$SB/e1/.env" COMPOSE_PROFILES || fail "COMPOSE_PROFILES is missing"
  assert_eq "" "$(env_of "$SB/e1/.env" COMPOSE_PROFILES)" "no bundled service"
  for k in POSTGRES_PASSWORD POSTGRES_USER POSTGRES_DB REDIS_PASSWORD; do
    if has_key "$SB/e1/.env" "$k"; then fail "$k was written although the service is external"; fi
  done
  assert_file_mode 600 "$SB/e1/.env"
  assert_contains "$OUT" "Database: external (db.example.com:5432, sslmode=verify-full); Redis: external (cache.example.com:6380, TLS)."
  assert_not_contains "$OUT$ERR" "$PG_PW"
  assert_not_contains "$OUT$ERR" "$REDIS_PW"
}

t_yes_external_database_only_keeps_the_bundled_redis() {
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1 "STATTER_DATABASE_URL=$PG_URL")
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/e2"
  assert_rc 0
  assert_eq "bundled-redis" "$(env_of "$SB/e2/.env" COMPOSE_PROFILES)"
  [ -n "$(env_of "$SB/e2/.env" REDIS_PASSWORD)" ] || fail "the bundled redis needs its password"
  if has_key "$SB/e2/.env" POSTGRES_PASSWORD; then fail "POSTGRES_PASSWORD for an external database"; fi
  assert_eq "" "$(env_of "$SB/e2/.env" REDIS_URL)"
}

t_yes_bundled_is_the_default() {
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/e3"
  assert_rc 0
  assert_eq "bundled-db,bundled-redis" "$(env_of "$SB/e3/.env" COMPOSE_PROFILES)"
  [ -n "$(env_of "$SB/e3/.env" POSTGRES_PASSWORD)" ] || fail "no POSTGRES_PASSWORD for the bundled database"
  [ -n "$(env_of "$SB/e3/.env" REDIS_PASSWORD)" ] || fail "no REDIS_PASSWORD for the bundled redis"
  assert_eq "" "$(env_of "$SB/e3/.env" DATABASE_URL)"
  assert_contains "$OUT" "Database: bundled; Redis: bundled."
}

t_yes_workers_storage_and_ports_from_flags() {
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1 "STATTER_S3_SECRET_KEY=$S3_SECRET")
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/e4" --http-port 9100 --https-port 9443 \
    --worker-region new-york --worker-concurrency 50 --allow-private-targets \
    --s3-bucket statter-files --s3-region auto --s3-endpoint https://acc.r2.cloudflarestorage.com/ --s3-access-key-id AKIATEST
  assert_rc 0
  assert_eq "9100 9443 9100" "$(env_of "$SB/e4/.env" HTTP_PORT) $(env_of "$SB/e4/.env" HTTPS_PORT) $(env_of "$SB/e4/.env" PUBLIC_PORT)"
  assert_eq "new-york 50 true" "$(env_of "$SB/e4/.env" WORKER_REGION) $(env_of "$SB/e4/.env" WORKER_CONCURRENCY) $(env_of "$SB/e4/.env" WORKER_ALLOW_PRIVATE_TARGETS)"
  assert_eq "statter-files" "$(env_of "$SB/e4/.env" AWS_S3_BUCKET)"
  assert_eq "auto" "$(env_of "$SB/e4/.env" AWS_REGION)"
  assert_eq "https://acc.r2.cloudflarestorage.com" "$(env_of "$SB/e4/.env" AWS_ENDPOINT)"
  assert_eq "https://acc.r2.cloudflarestorage.com" "$(env_of "$SB/e4/.env" AWS_PUBLIC_ENDPOINT)" "public endpoint follows the endpoint"
  assert_eq "true" "$(env_of "$SB/e4/.env" AWS_FORCE_PATH_STYLE)"
  assert_eq "AKIATEST" "$(env_of "$SB/e4/.env" AWS_ACCESS_KEY_ID)"
  assert_eq "$S3_SECRET" "$(env_of "$SB/e4/.env" AWS_SECRET_ACCESS_KEY)"
  assert_contains "$ERR" "monitors may reach private networks"
  assert_not_contains "$OUT$ERR" "$S3_SECRET"
}

t_secrets_are_refused_as_arguments() {
  local flag
  for flag in --database-url --redis-url --s3-secret-key; do
    run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/n" "$flag" whatever
    assert_rc 2 "$flag"
    assert_contains "$ERR" "process list"
  done
  assert_contains "$ERR" "STATTER_S3_SECRET_KEY"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/n" --database-url x
  assert_contains "$ERR" "STATTER_DATABASE_URL"
  assert_file_missing "$SB/n"
}

t_bad_values_stop_with_a_reason() {
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" --worker-region mars
  assert_rc 2; assert_contains "$ERR" "stockholm london new-york toronto singapore"
  for n in 0 201 abc; do
    run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" --worker-concurrency "$n"
    assert_rc 2 "concurrency $n"; assert_contains "$ERR" "1 to 200"
  done
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" --s3-bucket statter-files
  assert_rc 2; assert_contains "$ERR" "--s3-access-key-id"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" --s3-bucket statter-files --s3-access-key-id AKIA
  assert_rc 2; assert_contains "$ERR" "STATTER_S3_SECRET_KEY"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" --s3-region auto
  assert_rc 2; assert_contains "$ERR" "need --s3-bucket"
  run env "STATTER_DATABASE_URL=postgres://u:pw-secret-9@localhost:5432/statter" "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b"
  assert_rc 2; assert_contains "$ERR" "points at localhost"; assert_contains "$ERR" "host.docker.internal"
  assert_not_contains "$ERR" "pw-secret-9"
  run env "STATTER_REDIS_URL=redis://:p@ss@cache:6379" "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b"
  assert_rc 2; assert_contains "$ERR" "%40"
  assert_file_missing "$SB/b"
}

t_no_verify_and_plain_connections_are_said_out_loud() {
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1 "STATTER_DATABASE_URL=postgres://u:pw-1234567@db.example.com/statter?sslmode=no-verify")
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/w1"
  assert_rc 0
  assert_contains "$ERR" "NOT checked"
  EXTRA_ENV+=("STATTER_DATABASE_URL=postgres://u:pw-1234567@db.example.com/statter")
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/w2"
  assert_rc 0
  assert_contains "$ERR" "not encrypted"
}

t_dry_run_shows_the_modes_but_no_secret() {
  EXTRA_ENV+=("STATTER_DATABASE_URL=$PG_URL" "STATTER_S3_SECRET_KEY=$S3_SECRET")
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dry-run --dir "$SB/dr" --s3-bucket statter-files --s3-access-key-id AKIA
  assert_rc 0
  assert_contains "$OUT" "database: external (db.example.com:5432, sslmode=verify-full)  redis: bundled"
  assert_contains "$OUT" "storage: bucket statter-files"
  assert_contains "$OUT" "secret <set>"
  assert_not_contains "$OUT$ERR" "$PG_PW"
  assert_not_contains "$OUT$ERR" "$S3_SECRET"
  assert_file_missing "$SB/dr"
}

t_old_volume_does_not_matter_for_an_external_database() {
  echo "statter-selfhosted_postgres_data" >"$STUB_DIR/volumes"
  printf 'statter-%s:local\n' api scheduler worker web status >"$STUB_DIR/images"
  EXTRA_ENV+=("STATTER_DATABASE_URL=$PG_URL")
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/ov"
  assert_rc 0
  assert_no_log "volume rm"
  assert_not_contains "$ERR" "previous installation"
}

t_reachability_check_passes_only_host_and_port() {
  printf 'statter-%s:local\n' api scheduler worker web status >"$STUB_DIR/images"
  EXTRA_ENV+=("STATTER_DATABASE_URL=$PG_URL" "STATTER_REDIS_URL=$REDIS_URL_OK")
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/rc"
  assert_rc 0
  assert_log "run --rm --add-host host.docker.internal:host-gateway --entrypoint node statter-api:local -e .* db.example.com 5432$"
  assert_log "run --rm .* cache.example.com 6380$"
  assert_contains "$OUT" "Reached db.example.com:5432 from a container."
  # Unreachable: a warning, and the install goes on.
  : >"$STUB_DIR/log"
  stub_rc run 1
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --force --dir "$SB/rc"
  assert_rc 0
  assert_contains "$ERR" "could not open a connection to db.example.com:5432"
  assert_log " up -d --no-build"
  if grep -F -e "$PG_PW" -e "$REDIS_PW" "$STUB_DIR/log"; then fail "a password reached docker's arguments"; fi
}

t_status_and_upgrade_with_an_external_database() {
  EXTRA_ENV+=("STATTER_DATABASE_URL=$PG_URL")
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/st"
  assert_rc 0
  run "$BASH" "$SCRIPTS_DIR/install.sh" status --local --dir "$SB/st"
  assert_rc 0
  assert_contains "$OUT" "Database:   external (db.example.com:5432, sslmode=verify-full)"
  assert_contains "$OUT" "Redis:      bundled"
  assert_contains "$OUT" "run statter backup first"
  assert_not_contains "$OUT" "$PG_PW"
  : >"$STUB_DIR/log"
  run "$BASH" "$SCRIPTS_DIR/install.sh" upgrade --local --yes --dir "$SB/st"
  assert_rc 0
  assert_contains "$ERR" "external database: no backup is made here"
  assert_no_log "exec -T database"
}

t_redaction_masks_the_url_password_in_service_logs() {
  printf '%s\n' 'database|running|healthy|0' 'api|running|unhealthy|0' >"$STUB_DIR/out.ps-format.1"
  stub_rc up 1
  printf '%s\n' "api-1  | error: could not connect with $PG_PW_DECODED" "api-1  | url $PG_URL" >"$STUB_DIR/out.logs"
  EXTRA_ENV+=("STATTER_DATABASE_URL=$PG_URL")
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/rd"
  assert_rc 1
  assert_contains "$ERR" "could not connect with ***"
  assert_not_contains "$ERR" "$PG_PW_DECODED"
  assert_not_contains "$ERR" "$PG_PW"
}

t_statter_config_masks_connection_urls() {
  statter_env_set_sb() { . "$STATTER_HOME/lib/selfhosted-common.sh"; statter_env_set "$ENV_F" "$1" "$2"; }
  statter_env_set_sb DATABASE_URL "$PG_URL"
  statter_env_set_sb REDIS_URL "$REDIS_URL_OK"
  st config list
  assert_rc 0
  assert_contains "$OUT" "DATABASE_URL=********"
  assert_contains "$OUT" "REDIS_URL=********"
  assert_not_contains "$OUT" "$PG_PW"
}

# ---- the screens ---------------------------------------------------------------------------------

bksp() { printf '%*s' "$1" '' | tr ' ' '\177'; }

t_screens_every_advanced_group_with_a_wrong_answer_first() {
  local bad="postgres://u:pw@localhost/x"
  argv_spy
  # Welcome, domain (none), Advanced; Reverse proxy: No; Network: No; Storage: Yes, bucket, region, endpoint, public
  # endpoint (= endpoint), path style (default Yes), key id, secret; Workers: Yes, region down
  # twice (new-york), concurrency 0 (refused), erase, 50, private targets Yes; Database & cache: Yes, a
  # localhost URL (refused), erase, the real one, Redis.
  with_tty "" "" "j" "" "" "k" "statter-files" "eu-central-1" "https://s3.example.com" "" "" "AKIATEST123" "$S3_SECRET" \
    "k" "jj" "0" "$(bksp 1)50" "k" \
    "k" "$bad" "$(bksp ${#bad})$PG_URL" "$REDIS_URL_OK"
  EXTRA_ENV+=(TERM=xterm STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/t1" --no-bootstrap-admin
  assert_rc 0
  local f="$SB/t1/.env"
  assert_eq "statter-files eu-central-1 https://s3.example.com https://s3.example.com true AKIATEST123" \
    "$(env_of "$f" AWS_S3_BUCKET) $(env_of "$f" AWS_REGION) $(env_of "$f" AWS_ENDPOINT) $(env_of "$f" AWS_PUBLIC_ENDPOINT) $(env_of "$f" AWS_FORCE_PATH_STYLE) $(env_of "$f" AWS_ACCESS_KEY_ID)"
  assert_eq "$S3_SECRET" "$(env_of "$f" AWS_SECRET_ACCESS_KEY)"
  assert_eq "new-york 50 true" "$(env_of "$f" WORKER_REGION) $(env_of "$f" WORKER_CONCURRENCY) $(env_of "$f" WORKER_ALLOW_PRIVATE_TARGETS)"
  assert_eq "$PG_URL" "$(env_of "$f" DATABASE_URL)"
  assert_eq "$REDIS_URL_OK" "$(env_of "$f" REDIS_URL)"
  assert_eq "" "$(env_of "$f" COMPOSE_PROFILES)"
  assert_eq "7828" "$(env_of "$f" HTTP_PORT)" "Network was skipped"
  # The screens said why the answers were refused, and showed no secret.
  assert_contains "$ERR" "Use a number from 1 to 200."
  assert_contains "$ERR" "points at localhost"
  assert_contains "$ERR" "SSRF"
  assert_contains "$ERR" "postgres://statter:****************@db.example.com"
  assert_not_contains "$ERR" "$PG_PW"
  assert_not_contains "$ERR" "$REDIS_PW"
  assert_not_contains "$ERR" "$S3_SECRET"
  assert_not_contains "$OUT" "$S3_SECRET"
  assert_no_secret_in_argv
}

t_screens_enter_skips_every_group() {
  # Welcome, domain, Advanced, then Enter on each group question (Reverse proxy, Network, Storage,
  # Workers, DB).
  with_tty "" "" "j" "" "" "" "" ""
  EXTRA_ENV+=(TERM=xterm STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/t2" --no-bootstrap-admin
  assert_rc 0
  assert_contains "$ERR" "Reverse proxy: are you hosting this instance behind a reverse proxy?"
  assert_contains "$ERR" "Network: change the ports?"
  assert_contains "$ERR" "Storage: configure S3 file storage?"
  assert_contains "$ERR" "Workers: configure the bundled worker?"
  assert_contains "$ERR" "Database & cache: use an external PostgreSQL or Redis?"
  assert_eq "bundled-db,bundled-redis" "$(env_of "$SB/t2/.env" COMPOSE_PROFILES)"
  assert_eq "stockholm 10 false" "$(env_of "$SB/t2/.env" WORKER_REGION) $(env_of "$SB/t2/.env" WORKER_CONCURRENCY) $(env_of "$SB/t2/.env" WORKER_ALLOW_PRIVATE_TARGETS)"
  assert_eq "" "$(env_of "$SB/t2/.env" AWS_S3_BUCKET)"
}

t_screens_flags_and_environment_answer_their_groups() {
  # The storage flags and STATTER_DATABASE_URL take their groups off the screens.
  with_tty "" "" "j" "" "" "" ""
  EXTRA_ENV+=(TERM=xterm STATTER_SKIP_DOCKER=1 "STATTER_DATABASE_URL=$PG_URL" "STATTER_S3_SECRET_KEY=$S3_SECRET")
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/t3" --no-bootstrap-admin --s3-bucket statter-files --s3-access-key-id AKIA
  assert_rc 0
  assert_not_contains "$ERR" "Storage: configure"
  assert_not_contains "$ERR" "Database & cache"
  assert_eq "$PG_URL" "$(env_of "$SB/t3/.env" DATABASE_URL)"
}

t_secrets_from_the_environment_stay_out_of_argv() {
  argv_spy
  printf 'statter-%s:local\n' api scheduler worker web status >"$STUB_DIR/images"
  EXTRA_ENV+=("STATTER_DATABASE_URL=$PG_URL" "STATTER_REDIS_URL=$REDIS_URL_OK" "STATTER_S3_SECRET_KEY=$S3_SECRET")
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/a1" --s3-bucket statter-files --s3-access-key-id AKIA
  assert_rc 0
  run "$BASH" "$SCRIPTS_DIR/install.sh" status --local --dir "$SB/a1"
  assert_rc 0
  # configure reads, compares and rewrites them (the same values, plus one real change).
  printf '%s\n' 'api|running|healthy|0' 'worker|running|healthy|0' >"$STUB_DIR/out.ps-format.1"
  run "$BASH" "$SCRIPTS_DIR/install.sh" configure --local --yes --dir "$SB/a1" --worker-concurrency 20 --s3-bucket statter-files --s3-access-key-id AKIA
  assert_rc 0
  assert_eq "20" "$(env_of "$SB/a1/.env" WORKER_CONCURRENCY)"
  assert_not_contains "$OUT$ERR" "$PG_PW"
  assert_not_contains "$OUT$ERR" "$S3_SECRET"
  assert_no_secret_in_argv
}

run_tests
