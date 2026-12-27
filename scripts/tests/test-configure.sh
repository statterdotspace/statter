#!/usr/bin/env bash
# install.sh configure / statter configure: the Advanced groups again on an existing .env, with the
# current values as defaults; the changes, the risky ones, .env and the restart of only what reads it.
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

PG_PW='Pa%40ss-w0rd-xyz'
PG_PW_DECODED='Pa@ss-w0rd-xyz'
PG_URL="postgres://statter:${PG_PW}@db.example.com:5432/statter?sslmode=verify-full"
REDIS_PW='Redis-pw-123456'
REDIS_URL_OK="rediss://default:${REDIS_PW}@cache.example.com:6380"
S3_SECRET='S3cr3tValue+/xyz'

# The installed install.sh of the sandbox (it finds the installation through STATTER_HOME).
ic() { run "$BASH" "$STATTER_HOME/install.sh" configure "$@"; }
screens() { EXTRA_ENV+=(TERM=xterm); with_tty "$@"; }
bksp() { printf '%*s' "$1" '' | tr ' ' '\177'; }
env_sum() { sha256_str "$(cat "$ENV_F")"; }
set_env() { (. "$STATTER_HOME/lib/selfhosted-common.sh"; statter_env_set "$ENV_F" "$1" "$2"); }
unset_env() { (. "$STATTER_HOME/lib/selfhosted-common.sh"; statter_env_unset "$ENV_F" "$1"); }
healthy_stack() {
  printf '%s\n' 'database|running|healthy|0' 'redis|running|healthy|0' 'api|running|healthy|0' 'worker|running|healthy|0' \
    'scheduler|running||0' 'web|running|healthy|0' 'status|running|healthy|0' 'caddy|running||0' >"$STUB_DIR/out.ps-format.1"
}
up_line() { grep -E 'compose .* up ' "$STUB_DIR/log" | tail -n 1 | sed 's/.* up /up /'; }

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

assert_no_secret_anywhere() { # in argv of external commands, docker's log, stdout and stderr
  local s
  for s in "$PG_PW" "$PG_PW_DECODED" "$REDIS_PW" "$S3_SECRET"; do
    if grep -qF -- "$s" "$SB/argv.log" "$STUB_DIR/log" 2>/dev/null; then
      fail "a secret was passed as a command argument: $(grep -F -- "$s" "$SB/argv.log" "$STUB_DIR/log" | head -n 3)"
    fi
    assert_not_contains "$OUT$ERR" "$s" "a secret was shown"
  done
}

# ---- current values as defaults -------------------------------------------------------------------

t_enter_on_every_group_changes_nothing() {
  local before
  before="$(env_sum)"
  # The first screen, then Enter (No) on Reverse proxy, Network, Storage, Workers, Database & cache.
  screens "" "" "" "" "" ""
  ic
  assert_rc 0
  assert_contains "$OUT" "Nothing to change"
  assert_eq "$before" "$(env_sum)" ".env changed"
  assert_eq 0 "$(backup_count)" "no backup without a change"
  assert_no_log " up "
  # The first screen and the groups show what is set now.
  assert_contains "$ERR" "Change the settings of Statter"
  assert_contains "$ERR" "Reverse proxy: none, Statter faces the internet"
  assert_contains "$ERR" "Network: http://localhost:7828, HTTP port 7828, HTTPS port 7829"
  assert_contains "$ERR" "Storage: off (no bucket, uploads disabled)"
  assert_contains "$ERR" "Workers: region stockholm, 10 checks at a time, public targets only"
  assert_contains "$ERR" "Database & cache: PostgreSQL bundled, Redis bundled"
  assert_eq 5 "$(grep -o 'Change this?' <<<"$ERR" | wc -l | tr -d ' ')" "each group asks Change this?"
}

t_yes_into_every_group_and_enter_keeps_every_value() {
  local before
  before="$(env_sum)"
  # Proxy: Yes, mode (Enter = Statter itself); Network: Yes, HTTP and HTTPS port Enter; Storage: Yes,
  # bucket Enter (= skip, it is off); Workers: Yes, region, concurrency, private targets Enter;
  # Database & cache: Yes, PostgreSQL and Redis Enter (bundled).
  screens "" "k" "" "k" "" "" "k" "" "k" "" "" "" "k" "" ""
  ic
  assert_rc 0
  assert_contains "$OUT" "Nothing to change"
  assert_eq "$before" "$(env_sum)"
  assert_contains "$ERR" "HTTP port"
  assert_contains "$ERR" "(Enter = 7828)"
  assert_contains "$ERR" "(Enter = 7829)"
  assert_contains "$ERR" "(Enter = 10)"
  assert_eq 0 "$(backup_count)"
}

t_enter_keeps_every_value_of_a_configured_instance() {
  local before
  set_env PROXY_MODE behind; set_env APP_SCHEME https; set_env APP_DOMAIN s.example.com; set_env STATUS_DOMAIN status.s.example.com
  set_env PUBLIC_PORT ""; set_env TRUSTED_PROXIES "172.16.0.0/12"; set_env TRUST_PROXY_HOPS 3; set_env BIND_ADDRESS 127.0.0.1
  set_env AWS_S3_BUCKET statter-files; set_env AWS_REGION eu-central-1; set_env AWS_ACCESS_KEY_ID AKIATEST
  set_env AWS_SECRET_ACCESS_KEY "$S3_SECRET"
  set_env DATABASE_URL "$PG_URL"; set_env COMPOSE_PROFILES bundled-redis
  before="$(env_sum)"
  # Proxy: Yes, mode (Enter = yours), scheme, port, address, hops, trusted (all Enter), the hint;
  # Network is not asked behind a proxy; Storage: Yes, "Bucket settings", bucket, region, endpoint,
  # path style, key id, secret (all Enter); Workers: No; Database & cache: Yes, External + Enter
  # (keep the URL), Redis Enter.
  screens "" "k" "" "" "" "" "" "" "" "k" "" "" "" "" "" "" "" "" "k" "" "" ""
  ic
  assert_rc 0
  assert_contains "$OUT" "Nothing to change"
  assert_eq "$before" "$(env_sum)"
  assert_contains "$ERR" "Reverse proxy: behind yours (https://s.example.com), trusted"
  assert_contains "$ERR" "172.16.0.0/12, hops 2, Caddy on 127.0.0.1:7828"
  assert_contains "$ERR" "Storage: bucket statter-files (eu-central-1)"
  assert_contains "$ERR" "Database & cache: PostgreSQL external (db.example.com:5432,"
  assert_contains "$ERR" "Redis bundled"
  assert_contains "$ERR" "Enter = keep the current one"
  assert_contains "$ERR" "Enter = keep the current URL"
  assert_not_contains "$ERR" "$S3_SECRET"
  assert_not_contains "$ERR" "$PG_PW"
}

# ---- one group at a time on the screens -----------------------------------------------------------

t_screens_workers_with_a_wrong_answer_restart_worker_and_scheduler() {
  healthy_stack
  # Workers: Yes, region down twice (new-york), concurrency 0 (refused), erase, 50, private targets Enter
  # (No); the summary: Yes; the final screen: Enter.
  screens "" "" "" "" "k" "jj" "0" "$(bksp 1)50" "" "" "k" ""
  ic
  assert_rc 0
  assert_env WORKER_REGION new-york
  assert_env WORKER_CONCURRENCY 50
  assert_env WORKER_ALLOW_PRIVATE_TARGETS false
  assert_contains "$ERR" "Use a number from 1 to 200."
  assert_contains "$ERR" "Review the changes"
  assert_contains "$ERR" "Restarts: worker scheduler"
  assert_contains "$ERR" "Applying the new settings"
  assert_contains "$ERR" "The new settings are applied."
  assert_eq "up -d --no-build worker scheduler" "$(up_line)"
  assert_eq 1 "$(backup_count)"
  assert_file_mode 600 "$ENV_F"
  assert_file_mode 600 "$STATTER_HOME/$(backups)"
  assert_contains "$OUT" "WORKER_CONCURRENCY           10 -> 50"
}

t_screens_network_ports() {
  healthy_stack
  # Network: Yes, HTTP 9100, HTTPS Enter (keeps 7829); the ports warning: Yes; the summary: Yes.
  screens "" "" "k" "9100" "" "" "" "" "k" "k" ""
  ic
  assert_rc 0
  assert_eq "9100 7829 9100" "$(env_value HTTP_PORT) $(env_value HTTPS_PORT) $(env_value PUBLIC_PORT)"
  assert_contains "$ERR" "Change the ports to HTTP 9100, HTTPS 7829, public URL port 9100?"
  assert_contains "$ERR" "Update your reverse proxy and firewall"
  assert_eq "up -d --no-build caddy api web status" "$(up_line)"
}

t_screens_proxy_from_direct_to_behind() {
  healthy_stack
  # Proxy: Yes, mode up (your proxy), domain, scheme Enter (https), port Enter (7828), address,
  # hops, trusted, the hint; Storage, Workers, Database: No; the address warning: Yes; the ports
  # warning (PUBLIC_PORT is cleared): Yes; the summary: Yes.
  screens "" "k" "k" "S.Example.com" "" "" "127.0.0.1" "2" "172.16.0.0/12" "" "" "" "" "k" "k" "k" ""
  ic
  assert_rc 0
  assert_eq "behind https s.example.com status.s.example.com" "$(env_value PROXY_MODE) $(env_value APP_SCHEME) $(env_value APP_DOMAIN) $(env_value STATUS_DOMAIN)"
  assert_eq "7828 7829 [] 127.0.0.1 3 172.16.0.0/12" "$(env_value HTTP_PORT) $(env_value HTTPS_PORT) [$(env_value PUBLIC_PORT)] $(env_value BIND_ADDRESS) $(env_value TRUST_PROXY_HOPS) $(env_value TRUSTED_PROXIES)"
  assert_contains "$ERR" "Who terminates TLS for this instance?"
  assert_eq 1 "$(grep -o 'Network: http://localhost' <<<"$ERR" | wc -l | tr -d ' ')" "Network is not asked behind a proxy (only the first screen names it)"
  assert_contains "$ERR" "Change the public address to https://s.example.com?"
  assert_contains "$ERR" "--check-dns"
  assert_contains "$ERR" "Set up your reverse proxy"
  assert_eq "up -d --no-build caddy api web status" "$(up_line)"
  assert_contains "$OUT" "Your proxy: forward s.example.com and status.s.example.com to port 7828"
}

t_screens_any_proxy_is_refused_by_default() {
  set_env PROXY_MODE behind; set_env APP_SCHEME https; set_env APP_DOMAIN s.example.com; set_env STATUS_DOMAIN status.s.example.com
  set_env PUBLIC_PORT ""; set_env TRUSTED_PROXIES "172.16.0.0/12"; set_env TRUST_PROXY_HOPS 2
  local before
  before="$(env_sum)"
  # Trusted: 0.0.0.0/0, the warning: Enter (No) asks again; Enter keeps the current list.
  screens "" "k" "" "" "" "" "" "0.0.0.0/0" "" "" "" "" "" ""
  ic
  assert_rc 0
  assert_contains "$ERR" "WARNING: a /0 range lets ANY client forge X-Forwarded-For"
  assert_contains "$OUT" "Nothing to change"
  assert_eq "$before" "$(env_sum)"
}

t_screens_storage_on_with_a_hidden_secret_then_keep_it() {
  argv_spy
  healthy_stack
  # Storage: Yes, bucket, region, endpoint Enter (AWS S3), path style Enter, key id, secret; summary: Yes.
  screens "" "" "" "k" "statter-files" "eu-central-1" "" "" "AKIATEST123" "$S3_SECRET" "" "" "k" ""
  ic
  assert_rc 0
  assert_eq "statter-files eu-central-1 AKIATEST123 false" "$(env_value AWS_S3_BUCKET) $(env_value AWS_REGION) $(env_value AWS_ACCESS_KEY_ID) $(env_value AWS_FORCE_PATH_STYLE)"
  assert_env AWS_SECRET_ACCESS_KEY "$S3_SECRET"
  assert_contains "$ERR" "AWS_SECRET_ACCESS_KEY"
  assert_contains "$ERR" "*** (changed)"
  assert_eq "up -d --no-build api" "$(up_line)"
  assert_no_secret_anywhere
  # Again: only the region; Enter on the secret keeps it, and it is no change.
  : >"$STUB_DIR/log"
  screens "" "" "" "k" "" "" "us-west-2" "" "" "" "" "" "" "k" ""
  ic
  assert_rc 0
  assert_env AWS_REGION us-west-2
  assert_env AWS_SECRET_ACCESS_KEY "$S3_SECRET"
  assert_contains "$ERR" "Storage: bucket statter-files (eu-central-1)"
  assert_not_contains "$OUT" "AWS_SECRET_ACCESS_KEY"
  assert_contains "$OUT" "AWS_REGION"
  assert_no_secret_anywhere
}

t_screens_turn_storage_off() {
  healthy_stack
  set_env AWS_S3_BUCKET statter-files; set_env AWS_ACCESS_KEY_ID AKIATEST; set_env AWS_SECRET_ACCESS_KEY "$S3_SECRET"
  # Storage: Yes, "Turn uploads off"; summary: Yes.
  screens "" "" "" "k" "j" "" "" "k" ""
  ic
  assert_rc 0
  assert_eq "[] [] []" "[$(env_value AWS_S3_BUCKET)] [$(env_value AWS_ACCESS_KEY_ID)] [$(env_value AWS_SECRET_ACCESS_KEY)]"
  assert_contains "$OUT" "AWS_SECRET_ACCESS_KEY        *** -> (removed)"
  assert_not_contains "$OUT$ERR" "$S3_SECRET"
}

# ---- the database: data is never moved -------------------------------------------------------------

t_screens_bundled_to_external_is_refused_by_default() {
  local before
  before="$(env_sum)"
  # Database & cache: Yes, External, the URL, Redis Enter; the warning: Enter (No).
  screens "" "" "" "" "" "k" "j" "$PG_URL" "" ""
  ic
  assert_rc 1
  assert_contains "$ERR" "Move to an external PostgreSQL?"
  assert_contains "$ERR" "The data is NOT copied"
  assert_contains "$ERR" "pg_dump"
  assert_contains "$ERR" "stopped: nothing was changed"
  assert_eq "$before" "$(env_sum)"
  assert_eq 0 "$(backup_count)"
  assert_no_log " up "
  assert_not_contains "$ERR" "$PG_PW"
}

t_screens_bundled_to_external_confirmed() {
  argv_spy
  healthy_stack
  printf 'statter-%s:local\n' api scheduler worker web status >"$STUB_DIR/images"
  # As above, the warning: Yes; the summary: Yes.
  screens "" "" "" "" "" "k" "j" "$PG_URL" "" "k" "k" ""
  ic
  assert_rc 0
  assert_env DATABASE_URL "$PG_URL"
  assert_env COMPOSE_PROFILES bundled-redis
  assert_contains "$ERR" "COMPOSE_PROFILES follows the database / redis choice: 'bundled-redis'"
  assert_contains "$OUT" "DATABASE_URL                 bundled -> external (db.example.com:5432, sslmode=verify-full) *** (changed)"
  assert_contains "$OUT" "stop database"
  assert_eq "up -d --no-build api scheduler" "$(up_line)"
  assert_log "run --rm .* db.example.com 5432$"
  assert_no_secret_anywhere
}

t_yes_external_back_to_bundled_aligns_profiles_and_the_password() {
  healthy_stack
  set_env DATABASE_URL "$PG_URL"; set_env COMPOSE_PROFILES bundled-redis; unset_env POSTGRES_PASSWORD
  ic --yes --bundled-database
  assert_rc 0
  assert_env DATABASE_URL ""
  assert_env COMPOSE_PROFILES "bundled-db,bundled-redis"
  [ -n "$(env_value POSTGRES_PASSWORD)" ] || fail "the bundled database needs a POSTGRES_PASSWORD"
  assert_contains "$ERR" "Move back to the bundled PostgreSQL?"
  assert_contains "$OUT" "POSTGRES_PASSWORD"
  assert_not_contains "$OUT$ERR" "$(env_value POSTGRES_PASSWORD)"
  assert_eq "up -d --no-build api scheduler" "$(up_line)"
}

t_without_a_terminal_a_risky_change_needs_yes() {
  local before
  set_env DATABASE_URL "$PG_URL"; set_env COMPOSE_PROFILES bundled-redis
  before="$(env_sum)"
  ic --bundled-database
  assert_rc 1
  assert_contains "$ERR" "Re-run with --yes"
  assert_eq "$before" "$(env_sum)"
}

t_yes_external_redis_from_the_environment() {
  argv_spy
  healthy_stack
  EXTRA_ENV+=("STATTER_REDIS_URL=$REDIS_URL_OK")
  ic --yes
  assert_rc 0
  assert_env REDIS_URL "$REDIS_URL_OK"
  assert_env COMPOSE_PROFILES bundled-db
  assert_contains "$ERR" "Change where Redis runs?"
  assert_contains "$OUT" "external (cache.example.com:6380, TLS) *** (changed)"
  assert_no_secret_anywhere
}

# ---- flags (--yes / no terminal) --------------------------------------------------------------------

t_yes_changes_only_what_is_given() {
  healthy_stack
  local http
  http="$(env_value HTTP_PORT)"
  ic --yes --worker-concurrency 30
  assert_rc 0
  assert_env WORKER_CONCURRENCY 30
  assert_env WORKER_REGION stockholm
  assert_env HTTP_PORT "$http"
  assert_eq "up -d --no-build worker scheduler" "$(up_line)"
  assert_contains "$OUT" "WORKER_CONCURRENCY           10 -> 30"
  assert_eq 1 "$(backup_count)"
}

t_yes_proxy_needs_a_domain_then_switches_with_its_ports() {
  healthy_stack
  ic --yes --behind-proxy --trusted-proxies 172.16.0.0/12
  assert_rc 2
  assert_contains "$ERR" "statter domain set"
  set_env APP_SCHEME https; set_env APP_DOMAIN s.example.com; set_env STATUS_DOMAIN status.s.example.com
  set_env HTTP_PORT 80; set_env HTTPS_PORT 443; set_env PUBLIC_PORT ""
  ic --yes --behind-proxy --trusted-proxies 172.16.0.0/12 --proxy-hops 2 --bind-address 127.0.0.1
  assert_rc 0
  assert_eq "behind 7828 7829 172.16.0.0/12 3 127.0.0.1" "$(env_value PROXY_MODE) $(env_value HTTP_PORT) $(env_value HTTPS_PORT) $(env_value TRUSTED_PROXIES) $(env_value TRUST_PROXY_HOPS) $(env_value BIND_ADDRESS)"
  assert_env APP_SCHEME https
  assert_contains "$ERR" "Change the ports to HTTP 7828, HTTPS 7829, public URL port none?"
  assert_eq "up -d --no-build caddy api web status" "$(up_line)"
  # Back to direct: 80/443 for certificates, the proxy settings cleared.
  ic --yes --direct
  assert_rc 0
  assert_eq "direct 80 443 [] [] 1" "$(env_value PROXY_MODE) $(env_value HTTP_PORT) $(env_value HTTPS_PORT) [$(env_value TRUSTED_PROXIES)] [$(env_value BIND_ADDRESS)] $(env_value TRUST_PROXY_HOPS)"
  assert_contains "$ERR" "Stop using your reverse proxy?"
}

t_yes_any_proxy_needs_its_flag() {
  set_env PROXY_MODE behind; set_env APP_SCHEME https; set_env APP_DOMAIN s.example.com
  set_env TRUSTED_PROXIES "172.16.0.0/12"; set_env TRUST_PROXY_HOPS 2; set_env PUBLIC_PORT ""
  ic --yes --trusted-proxies 0.0.0.0/0
  assert_rc 2
  assert_contains "$ERR" "/0 range: ANY client could forge X-Forwarded-For"
  assert_env TRUSTED_PROXIES "172.16.0.0/12"
  healthy_stack
  ic --yes --trusted-proxies 0.0.0.0/0 --allow-any-proxy
  assert_rc 0
  assert_env TRUSTED_PROXIES "0.0.0.0/0"
  assert_contains "$ERR" "trusts every address (/0)"
  assert_eq "up -d --no-build caddy" "$(up_line)"
}

t_private_targets_screen_defaults_to_no_and_the_flag_warns() {
  local before
  before="$(env_sum)"
  # Workers: Yes, region, concurrency, then the SSRF question: Enter (No).
  screens "" "" "" "" "k" "" "" "" ""
  ic
  assert_rc 0
  assert_contains "$ERR" "SSRF"
  assert_eq "$before" "$(env_sum)"
  healthy_stack
  ic --yes --allow-private-targets
  assert_rc 0
  assert_env WORKER_ALLOW_PRIVATE_TARGETS true
  assert_contains "$ERR" "monitors may reach private networks"
  ic --yes --no-private-targets
  assert_rc 0
  assert_env WORKER_ALLOW_PRIVATE_TARGETS false
}

t_yes_storage_secret_only_from_the_environment() {
  healthy_stack
  set_env AWS_S3_BUCKET statter-files; set_env AWS_ACCESS_KEY_ID AKIATEST; set_env AWS_SECRET_ACCESS_KEY old-secret-value
  EXTRA_ENV+=("STATTER_S3_SECRET_KEY=$S3_SECRET")
  ic --yes
  assert_rc 0
  assert_env AWS_SECRET_ACCESS_KEY "$S3_SECRET"
  assert_env AWS_S3_BUCKET statter-files
  assert_contains "$OUT" "AWS_SECRET_ACCESS_KEY        *** -> *** (changed)"
  assert_not_contains "$OUT$ERR" "old-secret-value"
  assert_not_contains "$OUT$ERR" "$S3_SECRET"
}

t_dry_run_prints_the_changes_and_writes_nothing() {
  local before
  before="$(env_sum)"
  ic --dry-run --worker-concurrency 30 --bundled-redis
  assert_rc 0
  assert_contains "$OUT" "WORKER_CONCURRENCY           10 -> 30"
  assert_contains "$OUT" "[dry-run] nothing was written"
  assert_eq "$before" "$(env_sum)"
  assert_eq 0 "$(backup_count)"
  assert_no_log " up "
}

t_validation_is_the_installers() {
  local before
  before="$(env_sum)"
  ic --yes --worker-concurrency 0
  assert_rc 2; assert_contains "$ERR" "--worker-concurrency must be a number from 1 to 200"
  ic --yes --worker-region mars
  assert_rc 2; assert_contains "$ERR" "stockholm london new-york toronto singapore"
  ic --yes --http-port 80
  assert_rc 2; assert_contains "$ERR" "1024 to 65535"
  ic --yes --s3-bucket A_b
  assert_rc 2; assert_contains "$ERR" "is not a valid bucket name"
  ic --yes --s3-region auto
  assert_rc 2; assert_contains "$ERR" "need --s3-bucket"
  ic --yes --s3-bucket statter-files --s3-access-key-id AKIA
  assert_rc 2; assert_contains "$ERR" "STATTER_S3_SECRET_KEY"
  run env "STATTER_DATABASE_URL=postgres://u:pw-secret-9@localhost:5432/statter" "$BASH" "$STATTER_HOME/install.sh" configure --yes
  assert_rc 2; assert_contains "$ERR" "points at localhost"; assert_not_contains "$ERR" "pw-secret-9"
  ic --yes --database-url x
  assert_rc 2; assert_contains "$ERR" "process list"
  ic --yes --trusted-proxies 10.0.0.0/8
  assert_rc 2; assert_contains "$ERR" "need --behind-proxy"
  assert_eq "$before" "$(env_sum)"
}

t_options_that_are_not_configure_s() {
  ic --yes --domain example.com
  assert_rc 2; assert_contains "$ERR" "statter domain set"
  ic --yes --version 1.2.3
  assert_rc 2; assert_contains "$ERR" "upgrade"
  ic --yes --force
  assert_rc 2
  ic --yes --behind-proxy --direct
  assert_rc 2; assert_contains "$ERR" "contradict"
  run "$BASH" "$STATTER_HOME/install.sh" --yes --direct --dir "$SB/x"
  assert_rc 2; assert_contains "$ERR" "configure options"
}

t_nothing_given_without_a_terminal() {
  ic
  assert_rc 2
  assert_contains "$ERR" "nothing to change"
  ic --yes
  assert_rc 2
}

t_missing_env_and_unknown_directory() {
  mkdir -p "$SB/empty"
  ic --yes --worker-concurrency 5 --dir "$SB/empty"
  assert_rc 1
  assert_contains "$ERR" "no installation found in $SB/empty (missing .env)"
  assert_contains "$ERR" "install.sh install"
  ic --yes --worker-concurrency 5 --dir "$SB/no-such-dir"
  assert_rc 1
  assert_contains "$ERR" "no installation found in $SB/no-such-dir"
  assert_file_missing "$SB/no-such-dir"
}

t_a_failed_restart_keeps_env_and_says_how_to_go_back() {
  printf '%s\n' 'api|running|healthy|0' 'worker|running|unhealthy|0' >"$STUB_DIR/out.ps-format.1"
  stub_rc up 1
  printf '%s\n' "worker-1  | Error: WORKER_CONCURRENCY out of range" >"$STUB_DIR/out.logs"
  ic --yes --worker-concurrency 30
  assert_rc 1
  assert_env WORKER_CONCURRENCY 30
  assert_contains "$ERR" "the worker service did not start"
  assert_contains "$ERR" "WORKER_CONCURRENCY out of range"
  assert_contains "$ERR" "NOT rolled back"
  assert_contains "$ERR" "cp -p $STATTER_HOME/$(backups) $ENV_F"
  assert_contains "$ERR" "up -d --no-build worker scheduler"
}

t_not_healthy_after_the_restart_is_reported() {
  printf '%s\n' 'api|running|healthy|0' 'worker|running|unhealthy|0' >"$STUB_DIR/out.ps-format.1"
  printf '%s\n' "worker-1  | cannot reach api" >"$STUB_DIR/out.logs"
  ic --yes --worker-concurrency 30
  assert_rc 1
  assert_contains "$ERR" "the worker service did not start"
  assert_contains "$ERR" "NOT rolled back"
}

t_status_shows_the_new_values() {
  healthy_stack
  set_env APP_SCHEME https; set_env APP_DOMAIN s.example.com; set_env STATUS_DOMAIN status.s.example.com
  ic --yes --behind-proxy --trusted-proxies 10.0.0.0/8
  assert_rc 0
  run "$BASH" "$SCRIPTS_DIR/install.sh" status --local --dir "$STATTER_HOME"
  assert_rc 0
  assert_contains "$OUT" "Proxy:      behind your reverse proxy (TLS ends there); Caddy on *:7828 (plain HTTP); trusted: 10.0.0.0/8; TRUST_PROXY_HOPS=2"
}

# ---- statter configure, help --------------------------------------------------------------------------

t_statter_configure_hands_over_to_install_sh() {
  printf '#!/usr/bin/env bash\nprintf "%%s\\n" "$*" >"$STUB_DIR/install-args"\n' >"$STATTER_HOME/install.sh"
  st configure --yes --worker-concurrency 5
  assert_rc 0
  assert_eq "configure --dir $STATTER_HOME --yes --worker-concurrency 5" "$(cat "$STUB_DIR/install-args")"
  st configure --help
  assert_rc 0
  assert_contains "$OUT" "Usage: statter configure"
  st help
  assert_contains "$OUT" "configure"
}

t_install_help_and_the_existing_env_warning_name_configure() {
  run "$BASH" "$STATTER_HOME/install.sh" --help
  assert_rc 0
  assert_contains "$OUT" "configure: change the Advanced settings of an existing installation"
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/k"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/k" --worker-concurrency 20
  assert_rc 0
  assert_contains "$ERR" "ignored for an existing .env; use statter configure to change them"
}

run_tests
