#!/usr/bin/env bash
# Behind your own reverse proxy: address rules, --behind-proxy and its flags (--yes), the screens,
# what reaches .env, status / domain / config, and the Caddyfile / compose wiring.
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

lib_fn() { # <code>: runs with the functions of install.sh loaded (main is not called)
  make_lib
  printf '. "%s"\nset +e +u\ntrap - EXIT\n%s\n' "$SB/install-lib.sh" "$1" >"$SB/fn.sh"
  run "$BASH" "$SB/fn.sh"
}

env_of() { grep -E "^$2=" "$1" | tail -n 1 | cut -d= -f2-; }
has_key() { grep -Eq "^$2=" "$1"; }
bksp() { printf '%*s' "$1" '' | tr ' ' '\177'; }

PROXY_FLAGS=(--behind-proxy --domain s.example.com --admin-email me@example.com)

# ---- address rules ---------------------------------------------------------------------------------

t_cidr_and_address_rules() {
  lib_fn '
for a in 172.17.0.1 172.17.0.1/32 10.0.0.0/8 0.0.0.0/0 192.168.1.0/24 255.255.255.255 \
  ::1 ::/0 2001:db8::/32 fe80::1 2001:db8:0:0:0:0:0:1 ::ffff:10.0.0.1 2001:db8::1/128 \
  256.1.1.1 1.2.3 1.2.3.4/33 1.2.3.4/ 1.2.3.4/08 01.2.3.4 a.b.c.d 2001:db8::/129 2001:::1 1::2::3 \
  1:2:3:4:5:6:7:8:9 12345::1 :1 1: "*" "" "1.2.3.4 /8" 2001:db8::1%eth0 [::1]; do
  statter_valid_cidr "$a" && echo "OK [$a]" || echo "NO [$a]"
done
for a in 127.0.0.1 0.0.0.0 ::1 1.2.3.4/32 999.0.0.1; do statter_valid_ipv4 "$a" && echo "IP4 OK [$a]" || echo "IP4 NO [$a]"; done'
  assert_rc 0
  local a
  for a in 172.17.0.1 172.17.0.1/32 10.0.0.0/8 0.0.0.0/0 192.168.1.0/24 255.255.255.255 ::1 ::/0 2001:db8::/32 \
    fe80::1 2001:db8:0:0:0:0:0:1 ::ffff:10.0.0.1 2001:db8::1/128; do
    assert_contains "$OUT" "OK [$a]"
  done
  for a in 256.1.1.1 1.2.3 1.2.3.4/33 1.2.3.4/ 1.2.3.4/08 01.2.3.4 a.b.c.d 2001:db8::/129 2001:::1 1::2::3 \
    1:2:3:4:5:6:7:8:9 12345::1 :1 1: "*" "" "1.2.3.4 /8" 2001:db8::1%eth0 "[::1]"; do
    assert_contains "$OUT" "NO [$a]"
  done
  assert_contains "$OUT" "IP4 OK [127.0.0.1]"
  assert_contains "$OUT" "IP4 NO [::1]"
  assert_contains "$OUT" "IP4 NO [1.2.3.4/32]"
  assert_contains "$OUT" "IP4 NO [999.0.0.1]"
}

t_trusted_proxy_lists() {
  lib_fn '
ok() { tui_valid_trusted_proxies "$1" && echo "OK [$1] -> [$(proxy_list "$1")] any=$(proxies_trust_any "$1" && echo y || echo n)" || echo "NO [$1] $TUI_VALID_ERR"; }
ok "172.18.0.1/32,10.0.0.0/8"
ok " 172.18.0.1/32 , 2001:db8::/32  10.1.2.3 "
ok "private_ranges"
ok "10.0.0.0/8,0.0.0.0/0"
ok "::/0"
ok "10.0.0.0/8,nonsense"
ok ""
ok " , "
ok "10.0.0.*"'
  assert_rc 0
  assert_contains "$OUT" "OK [172.18.0.1/32,10.0.0.0/8] -> [172.18.0.1/32 10.0.0.0/8] any=n"
  assert_contains "$OUT" "-> [172.18.0.1/32 2001:db8::/32 10.1.2.3] any=n"
  assert_contains "$OUT" "OK [private_ranges] -> [private_ranges] any=n"
  assert_contains "$OUT" "OK [10.0.0.0/8,0.0.0.0/0] -> [10.0.0.0/8 0.0.0.0/0] any=y"
  assert_contains "$OUT" "OK [::/0] -> [::/0] any=y"
  assert_contains "$OUT" "NO [10.0.0.0/8,nonsense] 'nonsense' is not an IPv4/IPv6 address or CIDR"
  assert_contains "$OUT" "NO [] Name at least one address"
  assert_contains "$OUT" "NO [ , ] Name at least one address"
  assert_contains "$OUT" "NO [10.0.0.*] '10.0.0.*' is not"
}

# ---- --yes -------------------------------------------------------------------------------------------

t_yes_behind_proxy_writes_the_mode_trust_and_ports() {
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/p1" "${PROXY_FLAGS[@]}" \
    --trusted-proxies "172.18.0.1/32,10.0.0.0/8" --http-port 8080 --bind-address 127.0.0.1
  assert_rc 0
  local f="$SB/p1/.env"
  assert_eq "behind https s.example.com status.s.example.com" \
    "$(env_of "$f" PROXY_MODE) $(env_of "$f" APP_SCHEME) $(env_of "$f" APP_DOMAIN) $(env_of "$f" STATUS_DOMAIN)"
  assert_eq "8080 8081 [] 127.0.0.1" "$(env_of "$f" HTTP_PORT) $(env_of "$f" HTTPS_PORT) [$(env_of "$f" PUBLIC_PORT)] $(env_of "$f" BIND_ADDRESS)"
  assert_eq "172.18.0.1/32 10.0.0.0/8" "$(env_of "$f" TRUSTED_PROXIES)"
  assert_eq "2" "$(env_of "$f" TRUST_PROXY_HOPS)" "your proxy + Caddy"
  assert_eq 1 "$(grep -c '^APP_SCHEME=' "$f")" "one APP_SCHEME line"
  assert_eq 1 "$(grep -c '^PUBLIC_PORT=' "$f")" "one PUBLIC_PORT line"
  assert_file_mode 600 "$f"
  assert_contains "$OUT" "Dashboard:  https://s.example.com"
  assert_not_contains "$OUT" "s.example.com:8080"
  assert_contains "$OUT" "Your reverse proxy: point DNS for these names at it"
  assert_contains "$OUT" "port 8080 (plain HTTP"
  assert_not_contains "$OUT" "Certificates are issued automatically"
}

t_yes_behind_proxy_hops_scheme_and_default_port() {
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/p2" "${PROXY_FLAGS[@]}" \
    --trusted-proxies 10.0.0.0/8 --proxy-hops 2 --public-scheme http
  assert_rc 0
  local f="$SB/p2/.env"
  assert_eq "http 3 7828 7829" "$(env_of "$f" APP_SCHEME) $(env_of "$f" TRUST_PROXY_HOPS) $(env_of "$f" HTTP_PORT) $(env_of "$f" HTTPS_PORT)"
  assert_eq "" "$(env_of "$f" BIND_ADDRESS)" "BIND_ADDRESS without --bind-address"
  assert_contains "$OUT" "Dashboard:  http://s.example.com"
}

t_yes_behind_proxy_refuses_missing_or_unsafe_values() {
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" "${PROXY_FLAGS[@]}"
  assert_rc 2; assert_contains "$ERR" "--behind-proxy needs --trusted-proxies"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" --behind-proxy --trusted-proxies 10.0.0.0/8
  assert_rc 2; assert_contains "$ERR" "--behind-proxy needs --domain"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" "${PROXY_FLAGS[@]}" --trusted-proxies "10.0.0.0/8,0.0.0.0/0"
  assert_rc 2; assert_contains "$ERR" "/0 range: ANY client could forge X-Forwarded-For"; assert_contains "$ERR" "--allow-any-proxy"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" "${PROXY_FLAGS[@]}" --trusted-proxies "::/0"
  assert_rc 2; assert_contains "$ERR" "/0 range"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" "${PROXY_FLAGS[@]}" --trusted-proxies "10.0.0.0/33"
  assert_rc 2; assert_contains "$ERR" "--trusted-proxies: '10.0.0.0/33' is not"
  for n in 0 10 abc; do
    run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" "${PROXY_FLAGS[@]}" --trusted-proxies 10.0.0.0/8 --proxy-hops "$n"
    assert_rc 2 "hops $n"; assert_contains "$ERR" "1 to 9"
  done
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" "${PROXY_FLAGS[@]}" --trusted-proxies 10.0.0.0/8 --public-scheme ftp
  assert_rc 2; assert_contains "$ERR" "https or http"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" --trusted-proxies 10.0.0.0/8
  assert_rc 2; assert_contains "$ERR" "need --behind-proxy"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" --allow-any-proxy
  assert_rc 2; assert_contains "$ERR" "need --behind-proxy"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" --bind-address ::1
  assert_rc 2; assert_contains "$ERR" "IPv4 address"
  # With a domain and no proxy the ports stay refused: certificates need 80/443.
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b" --domain s.example.com --admin-email me@example.com --http-port 8080
  assert_rc 2; assert_contains "$ERR" "cannot be combined with --domain"
  assert_file_missing "$SB/b"
}

t_yes_any_proxy_only_with_its_own_flag_and_a_warning() {
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/a" "${PROXY_FLAGS[@]}" --trusted-proxies 0.0.0.0/0 --allow-any-proxy
  assert_rc 0
  assert_eq "0.0.0.0/0" "$(env_of "$SB/a/.env" TRUSTED_PROXIES)"
  assert_contains "$ERR" "trusts every address (/0)"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/pr" "${PROXY_FLAGS[@]}" --trusted-proxies private_ranges
  assert_rc 0
  assert_eq "private_ranges" "$(env_of "$SB/pr/.env" TRUSTED_PROXIES)"
  assert_contains "$ERR" "includes private_ranges"
}

t_without_the_proxy_nothing_new_is_written() {
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/d1"
  assert_rc 0
  # Absent, or the template's defaults.
  case "$(env_of "$SB/d1/.env" PROXY_MODE)" in "" | direct) ;; *) fail "PROXY_MODE changed for a quick start" ;; esac
  case "$(env_of "$SB/d1/.env" TRUST_PROXY_HOPS)" in "" | 1) ;; *) fail "TRUST_PROXY_HOPS changed for a quick start" ;; esac
  assert_eq "[] []" "[$(env_of "$SB/d1/.env" TRUSTED_PROXIES)] [$(env_of "$SB/d1/.env" BIND_ADDRESS)]"
  assert_eq "http 7828 7829 7828" "$(env_of "$SB/d1/.env" APP_SCHEME) $(env_of "$SB/d1/.env" HTTP_PORT) $(env_of "$SB/d1/.env" HTTPS_PORT) $(env_of "$SB/d1/.env" PUBLIC_PORT)"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/d2" --domain s.example.com --admin-email me@example.com
  assert_rc 0
  assert_eq "https 80 443 []" "$(env_of "$SB/d2/.env" APP_SCHEME) $(env_of "$SB/d2/.env" HTTP_PORT) $(env_of "$SB/d2/.env" HTTPS_PORT) [$(env_of "$SB/d2/.env" PUBLIC_PORT)]"
  case "$(env_of "$SB/d2/.env" PROXY_MODE)" in "" | direct) ;; *) fail "PROXY_MODE changed for a direct https install" ;; esac
  assert_contains "$OUT" "Certificates are issued automatically"
}

t_dry_run_describes_the_proxy_and_writes_nothing() {
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dry-run --dir "$SB/dr" "${PROXY_FLAGS[@]}" \
    --trusted-proxies "172.18.0.1/32,10.0.0.0/8" --proxy-hops 2 --http-port 8080 --bind-address 127.0.0.1
  assert_rc 0
  assert_contains "$OUT" "proxy: behind your reverse proxy (TLS ends there; Caddy issues no certificates): public https://s.example.com, Caddy on 127.0.0.1, port 8080 (plain HTTP)"
  assert_contains "$OUT" "PROXY_MODE=behind TRUSTED_PROXIES=172.18.0.1/32 10.0.0.0/8 TRUST_PROXY_HOPS=3 (your 2 + Caddy)"
  assert_contains "$OUT" "HTTP_PORT=8080 HTTPS_PORT=8081 PUBLIC_PORT="
  assert_file_missing "$SB/dr"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dry-run --dir "$SB/dr"
  assert_rc 0
  assert_contains "$OUT" "proxy: direct (Caddy faces the internet)"
}

t_existing_env_ignores_the_proxy_flags() {
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/k"
  assert_rc 0
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/k" "${PROXY_FLAGS[@]}" --trusted-proxies 10.0.0.0/8
  assert_rc 0
  assert_contains "$ERR" "reverse proxy"
  assert_contains "$ERR" "ignored for an existing .env"
  assert_not_contains "$(cat "$SB/k/.env")" "PROXY_MODE=behind" "an existing .env was changed"
}

# ---- the screens ---------------------------------------------------------------------------------

t_screens_behind_proxy_with_wrong_answers_first() {
  # Welcome, no domain, Advanced; Reverse proxy: Yes (k); domain: Enter (refused, needed), then
  # the name; scheme: https (Enter); port 8080; listen address "nope" (refused), erase, 127.0.0.1;
  # hops "x" (refused), erase, 2; trusted "10.0.0.0/8,0.0.0.0/0", the warning: No (Enter), so asked
  # again: a bad entry (refused), erase, the real list; the proxy hint (Enter); Network is not
  # asked; Enter skips Storage, Workers and Database & cache.
  local any="10.0.0.0/8,0.0.0.0/0" bad="10.0.0.0/99" good="172.18.0.1/32, 10.0.0.0/8"
  with_tty "" "" "j" "k" "" "S.Example.com" "" "8080" "nope" "$(bksp 4)127.0.0.1" "x" "$(bksp 1)2" \
    "$any" "" "$bad" "$(bksp ${#bad})$good" "" "" "" ""
  EXTRA_ENV+=(TERM=xterm STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/t1" --no-bootstrap-admin
  assert_rc 0
  local f="$SB/t1/.env"
  assert_eq "behind https s.example.com 8080 127.0.0.1 3" \
    "$(env_of "$f" PROXY_MODE) $(env_of "$f" APP_SCHEME) $(env_of "$f" APP_DOMAIN) $(env_of "$f" HTTP_PORT) $(env_of "$f" BIND_ADDRESS) $(env_of "$f" TRUST_PROXY_HOPS)"
  assert_eq "172.18.0.1/32 10.0.0.0/8" "$(env_of "$f" TRUSTED_PROXIES)"
  assert_contains "$ERR" "Reverse proxy: are you hosting this instance behind a reverse proxy?"
  assert_contains "$ERR" "This one is needed."
  assert_contains "$ERR" "Use an IPv4 address, like 127.0.0.1."
  assert_contains "$ERR" "Use a number from 1 to 9."
  assert_contains "$ERR" "WARNING: a /0 range lets ANY client forge X-Forwarded-For"
  assert_contains "$ERR" "'10.0.0.0/99' is not an IPv4/IPv6 address or CIDR"
  assert_contains "$ERR" "Set up your reverse proxy"
  assert_contains "$ERR" "forward to http://127.0.0.1:8080"
  assert_contains "$ERR" "WebSocket upgrades for /socket.io/"
  assert_not_contains "$ERR" "Network: change the ports?"
  assert_contains "$ERR" "Your proxy: forward s.ex"
}

t_screens_any_proxy_needs_the_confirmation() {
  # As above, but Yes (k) on the warning: 0.0.0.0/0 is kept.
  with_tty "" "example.org" "j" "k" "" "" "" "" "0.0.0.0/0" "k" "" "" "" ""
  EXTRA_ENV+=(TERM=xterm STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/t2" --no-bootstrap-admin
  assert_rc 0
  assert_eq "0.0.0.0/0 2 7828 example.org" "$(env_of "$SB/t2/.env" TRUSTED_PROXIES) $(env_of "$SB/t2/.env" TRUST_PROXY_HOPS) $(env_of "$SB/t2/.env" HTTP_PORT) $(env_of "$SB/t2/.env" APP_DOMAIN)"
  assert_not_contains "$ERR" "Public domain of this instance" "the domain was answered already"
}

t_screens_flag_answers_the_proxy_group() {
  # --behind-proxy with its flags takes the group off the screens; a domain still comes from them.
  with_tty "" "example.org" "j" "" "" ""
  EXTRA_ENV+=(TERM=xterm STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/t3" --no-bootstrap-admin --behind-proxy --trusted-proxies 10.0.0.0/8
  assert_rc 0
  assert_not_contains "$ERR" "Reverse proxy: are you"
  assert_not_contains "$ERR" "Network: change the ports?"
  assert_eq "behind example.org 10.0.0.0/8" "$(env_of "$SB/t3/.env" PROXY_MODE) $(env_of "$SB/t3/.env" APP_DOMAIN) $(env_of "$SB/t3/.env" TRUSTED_PROXIES)"
}

# ---- status, domain, config --------------------------------------------------------------------------

t_status_shows_the_proxy_mode_and_trust() {
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/s" "${PROXY_FLAGS[@]}" --trusted-proxies "172.18.0.1/32,10.0.0.0/8" --bind-address 127.0.0.1
  assert_rc 0
  run "$BASH" "$SCRIPTS_DIR/install.sh" status --local --dir "$SB/s"
  assert_rc 0
  assert_contains "$OUT" "Proxy:      behind your reverse proxy (TLS ends there); Caddy on 127.0.0.1:7828 (plain HTTP); trusted: 172.18.0.1/32 10.0.0.0/8; TRUST_PROXY_HOPS=2"
  assert_not_contains "$OUT" "$(env_of "$SB/s/.env" JWT_SECRET)"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/s2"
  run "$BASH" "$SCRIPTS_DIR/install.sh" status --local --dir "$SB/s2"
  assert_rc 0
  assert_contains "$OUT" "Proxy:      direct (Caddy faces the internet)"
}

t_domain_set_behind_proxy_keeps_ports_and_promises_no_certificates() {
  st config set PROXY_MODE behind TRUSTED_PROXIES 10.0.0.0/8 TRUST_PROXY_HOPS 2 --no-restart
  assert_rc 0
  # The quick-start layout (7828/7829/7828) would be reset to 80/443 for a direct https domain.
  st domain set statter.example.com --no-restart
  assert_rc 0
  assert_env APP_SCHEME https
  assert_env HTTP_PORT 7828
  assert_env HTTPS_PORT 7829
  assert_contains "$OUT" "Behind your reverse proxy (PROXY_MODE=behind)"
  assert_contains "$OUT" "port 7828 (plain HTTP)"
  assert_contains "$OUT" "Caddy requests none"
  assert_not_contains "$OUT" "Caddy requests the certificates"
  assert_not_contains "$OUT" "pointing at this server's public IP"
}

t_config_restarts_only_caddy_for_the_proxy_settings() {
  st config set TRUSTED_PROXIES "10.0.0.0/8 172.18.0.1/32" PROXY_MODE behind --dry-run
  assert_rc 0
  assert_contains "$OUT" "services restarted: caddy"
  st config set TRUST_PROXY_HOPS 2 --dry-run
  assert_rc 0
  assert_contains "$OUT" "services restarted: api"
  st config set TRUSTED_PROXIES "10.0.0.0/8 172.18.0.1/32" --no-restart
  assert_rc 0
  assert_env TRUSTED_PROXIES "10.0.0.0/8 172.18.0.1/32"
}

# ---- Caddyfile and compose ---------------------------------------------------------------------------

t_caddyfile_and_compose_wiring() {
  local c="$REPO_ROOT/infra/docker/Caddyfile.selfhosted" y="$REPO_ROOT/infra/docker/docker-compose.selfhosted.yml" behind direct
  assert_contains "$(cat "$c")" 'trusted_proxies static {$TRUSTED_PROXIES}'
  assert_contains "$(cat "$c")" 'import statter_sites_{$PROXY_MODE:direct}'
  behind="$(awk '/^\(statter_sites_behind\)/,/^}/' "$c")"
  direct="$(awk '/^\(statter_sites_direct\)/,/^}/' "$c")"
  assert_contains "$behind" 'http://{$APP_DOMAIN:localhost}'
  assert_not_contains "$behind" "on_demand" "no certificates behind a proxy"
  assert_not_contains "$behind" "https://"
  assert_contains "$direct" "on_demand"
  # Every public site keeps /api/internal/* and /api/notifications/internal/* at 404.
  assert_contains "$(awk '/^\(statter_api\)/,/^}/' "$c")" "import statter_api_internal_deny"
  assert_contains "$(awk '/^\(statter_public_api\)/,/^}/' "$c")" "import statter_api_internal_deny"
  assert_eq 3 "$(grep -cE 'import statter_(dashboard|status|custom_domain)$' <<<"$behind")"
  assert_eq 3 "$(grep -cE 'import statter_(dashboard|status|custom_domain)$' <<<"$direct")"
  assert_contains "$(cat "$y")" 'TRUST_PROXY_HOPS: ${TRUST_PROXY_HOPS:-1}'
  if grep -q 'TRUST_PROXY_HOPS: "1"' "$y"; then fail "TRUST_PROXY_HOPS is still fixed in compose"; fi
  assert_contains "$(cat "$y")" 'PROXY_MODE: ${PROXY_MODE:-direct}'
  assert_contains "$(cat "$y")" 'TRUSTED_PROXIES: ${TRUSTED_PROXIES:-}'
  assert_contains "$(cat "$y")" '"${BIND_ADDRESS:+${BIND_ADDRESS}:}${HTTP_PORT:-80}:80"'
}

run_tests
