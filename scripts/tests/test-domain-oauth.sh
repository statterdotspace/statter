#!/usr/bin/env bash
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

before() { cp "$ENV_F" "$SB/env.before"; }
assert_env_unchanged() { cmp -s "$SB/env.before" "$ENV_F" || fail ".env changed: $(diff "$SB/env.before" "$ENV_F" | head -c 400)"; }

t_domain_set_writes_every_dependent_variable() {
  st domain set Statter.Example.com
  assert_rc 0
  assert_env APP_SCHEME https
  assert_env APP_DOMAIN statter.example.com
  assert_env STATUS_DOMAIN status.statter.example.com
  assert_env STORAGE_DOMAIN storage.statter.example.com
  assert_env AWS_PUBLIC_ENDPOINT https://storage.statter.example.com
  assert_log ' up -d caddy api web status$'
  assert_contains "$OUT" "statter.example.com"
  assert_contains "$OUT" "status.statter.example.com"
  assert_contains "$OUT" "storage.statter.example.com"
  assert_contains "$OUT" "Ports 80 and 443"
  assert_eq 1 "$(backup_count)"
}

t_domain_set_matches_the_installer_rules() {
  # The same derivation as statter_render_env, which the installer uses.
  . "$STATTER_HOME/lib/selfhosted-common.sh"
  statter_render_env "$STATTER_HOME/.env.selfhosted.example" "$SB/rendered.env" example.org "" "" "" ""
  st domain set example.org
  for k in APP_SCHEME APP_DOMAIN STATUS_DOMAIN STORAGE_DOMAIN AWS_PUBLIC_ENDPOINT; do
    assert_eq "$(statter_env_get "$SB/rendered.env" $k)" "$(env_value $k)" "$k differs from the installer's"
  done
}

t_http_keeps_plain_urls() {
  st domain set lan.example.com --http
  assert_rc 0
  assert_env APP_SCHEME http
  assert_env AWS_PUBLIC_ENDPOINT http://storage.lan.example.com
  assert_contains "$OUT" "Plain HTTP"
}

t_public_port_is_part_of_the_storage_url() {
  st domain set statter.example.com --public-port 8443
  assert_rc 0
  assert_env PUBLIC_PORT 8443
  assert_env AWS_PUBLIC_ENDPOINT https://storage.statter.example.com:8443
  st config set PUBLIC_PORT 9443 --no-restart
  st domain set statter.example.com
  assert_env AWS_PUBLIC_ENDPOINT https://storage.statter.example.com:9443 "an existing PUBLIC_PORT is honoured"
  st domain set statter.example.com --public-port none
  assert_env PUBLIC_PORT ""
  assert_env AWS_PUBLIC_ENDPOINT https://storage.statter.example.com
}

t_custom_status_and_storage_names() {
  st domain set statter.example.com --status-domain pages.example.com --storage-domain files.example.com
  assert_rc 0
  assert_env STATUS_DOMAIN pages.example.com
  assert_env STORAGE_DOMAIN files.example.com
  assert_env AWS_PUBLIC_ENDPOINT https://files.example.com
}

t_invalid_hosts_are_refused() {
  before
  for h in "https://x.example.com" "x.example.com:8080" "x.example.com/path" "a b" "-bad" "x_y.com"; do
    st domain set "$h"
    assert_rc 2 "host [$h]"
  done
  st domain set
  assert_rc 2
  st domain set a.example.com b.example.com
  assert_rc 2
  st domain set ok.example.com --status-domain "bad name"
  assert_rc 2
  assert_env_unchanged
}

t_localhost_stays_plain_http() {
  st domain set localhost
  assert_rc 0
  assert_env APP_SCHEME http
}

t_dry_run_and_no_restart() {
  before
  st domain set statter.example.com --dry-run
  assert_rc 0
  assert_contains "$OUT" "[dry-run]"
  assert_env_unchanged
  assert_eq "" "$(cat "$STUB_DIR/log")"
  st domain set statter.example.com --no-restart
  assert_rc 0
  assert_no_log ' up -d'
  assert_contains "$OUT" "up -d caddy api web status"
}

t_check_dns_reports_per_name() {
  printf 'statter.example.com\n' >"$STUB_DIR/dns-ok"
  st domain set statter.example.com --check-dns
  assert_rc 0
  assert_contains "$OUT" "ok       statter.example.com"
  assert_contains "$OUT" "missing  status.statter.example.com"
  assert_contains "$OUT" "missing  storage.statter.example.com"
}

t_oauth_set_reads_the_secret_from_stdin() {
  with_stdin "gh-secret-value-123"
  st oauth set github --client-id Iv1.abc123 --client-secret-stdin
  assert_rc 0
  assert_env GITHUB_CLIENT_ID Iv1.abc123
  assert_env GITHUB_CLIENT_SECRET gh-secret-value-123
  assert_contains "$OUT" "http://localhost/api/auth/github/callback"
  assert_not_contains "$OUT$ERR" "gh-secret-value-123"
  assert_not_contains "$(cat "$STUB_DIR/log")" "gh-secret-value-123"
  assert_log ' up -d api$'
}

t_oauth_callback_follows_the_domain_and_override() {
  st domain set statter.example.com --no-restart
  with_stdin "g-secret-123456"
  st oauth set google --client-id gid.apps --client-secret-stdin
  assert_contains "$OUT" "https://statter.example.com/api/auth/google/callback"
  with_stdin "g-secret-123456"
  st oauth set google --client-id gid.apps --client-secret-stdin --redirect-uri https://auth.example.com/cb
  assert_env GOOGLE_REDIRECT_URI https://auth.example.com/cb
  assert_contains "$OUT" "https://auth.example.com/cb"
}

t_oauth_refuses_secrets_in_arguments() {
  before
  st oauth set google --client-id x --client-secret abc
  assert_rc 2
  st oauth set google --client-id x
  assert_rc 2 "no secret and no terminal"
  with_stdin "abc12345"
  st oauth set gitlab --client-id x --client-secret-stdin
  assert_rc 2
  st oauth set
  assert_rc 2
  assert_env_unchanged
}

t_oauth_status_and_unset() {
  st oauth status
  assert_contains "$OUT" "google  not configured"
  with_stdin "abc12345"
  st oauth set google --client-id gid --client-secret-stdin --no-restart
  st oauth status
  assert_contains "$OUT" "google  configured"
  assert_contains "$OUT" "github  not configured"
  assert_not_contains "$OUT" "abc12345"
  st oauth unset google
  assert_rc 0
  assert_env GOOGLE_CLIENT_ID ""
  st oauth status
  assert_contains "$OUT" "google  not configured"
}

t_oauth_secret_from_the_terminal() {
  with_tty gid.apps "typed-secret-1"
  st oauth set google --no-restart
  assert_rc 0
  assert_env GOOGLE_CLIENT_SECRET typed-secret-1
  assert_not_contains "$OUT$ERR" "typed-secret-1"
}

run_tests
