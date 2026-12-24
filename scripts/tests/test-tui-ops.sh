#!/usr/bin/env bash
# The screens of install.sh beyond the install itself: validating the domain, installing Docker,
# upgrade, status and forget-admin-password; and their plain-text counterparts.
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

tui_fn() { # <code>: runs with the functions of install.sh loaded
  make_lib
  printf '. "%s"\nset +e +u\ntrap - EXIT\n%s\n' "$SB/install-lib.sh" "$1" >"$SB/fn.sh"
  run "$BASH" "$SB/fn.sh"
}

# tui_screen <cols> <rows> <code>: the code draws at that size to stdout; OUT without escape codes.
tui_screen() {
  tui_fn "exec 5>&1; exec 3</dev/null; tui_init; TUI_COLS=$1; TUI_ROWS=$2
if [ $1 -lt 60 ]; then TUI_NARROW=true; TUI_W=\$(($1 - 2)); else TUI_NARROW=false; TUI_W=\$(($1 - 4)); [ \$TUI_W -gt 72 ] && TUI_W=72; fi
$3"
  OUT="$(printf '%s' "$OUT" | sed $'s/\033\\[[0-9;?]*[A-Za-z]//g')"
}

has_esc() { case "$1" in *$'\033'*) return 0 ;; esac; return 1; }
plain() { printf '%s' "$1" | sed $'s/\033\\[[0-9;?]*[A-Za-z]//g'; }
max_line_width() { plain "$1" | awk '{ if (length($0) > w) w = length($0) } END { print w + 0 }'; }
env_of() { grep -E "^$2=" "$1" | tail -n 1 | cut -d= -f2-; }
keys() { printf '%s\n' "$@" >"$SB/keys"; }
# The marked (default or chosen) menu line.
# The first marked menu line: the default, as the screen is first drawn.
marked() { plain "$1" | grep -E '^ *(●|\(\*\)) ' | head -n 1; }
flat() { plain "$1" | tr -s ' \n' '  '; }

healthy_ps() {
  printf '%s\n' 'database|running|healthy|0' 'redis|running|healthy|0' 'api|running|healthy|0' 'caddy|running||0' >"$STUB_DIR/out.ps-format.1"
}

# ---- validating the domain ----------------------------------------------------------------------

SERVER=198.51.100.7
OTHER=203.0.113.9
dns_point() { # <address>: both names have this A record
  printf 'A %s\n' "$1" >"$STUB_DIR/dns.example.com"
  printf 'A %s\n' "$1" >"$STUB_DIR/dns.status.example.com"
}
dig_checks() { echo $(( $(grep -c . "$STUB_DIR/dig.calls" 2>/dev/null || echo 0) / 4 )); }

install_plain() { # <dir> [flags...]: an unattended install with a domain (no docker)
  local d="$1"
  shift
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$d" --domain example.com --admin-email me@example.com "$@"
}

t_dns_pointing_here_is_one_ok_line_per_name() {
  echo "$SERVER" >"$STUB_DIR/addrs"
  dns_point "$SERVER"
  install_plain "$SB/d1"
  assert_rc 0
  assert_contains "$OUT" "Validating domain ..."
  assert_contains "$OUT" "  ok        example.com: $SERVER (this server)"
  assert_contains "$OUT" "  ok        status.example.com: $SERVER (this server)"
  assert_not_contains "$ERR" "DNS"
  assert_file_exists "$SB/d1/.env"
  [ ! -e "$STUB_DIR/network" ] || fail "the DNS check used the network: $(cat "$STUB_DIR/network")"
}

t_dns_elsewhere_without_a_terminal_warns_and_installs() {
  echo "$SERVER" >"$STUB_DIR/addrs"
  dns_point "$OTHER"
  install_plain "$SB/d2"
  assert_rc 0
  assert_contains "$OUT" "  elsewhere example.com: $OTHER, not this server"
  assert_contains "$OUT" "  A example.com $SERVER"
  assert_contains "$OUT" "  A status.example.com $SERVER"
  assert_contains "$ERR" "WARNING: DNS of example.com and status.example.com does not point at this server yet"
  assert_file_exists "$SB/d2/.env"
  assert_eq 1 "$(dig_checks)" "one check without a terminal"
}

screens_install() { # <dir> <answers...>: welcome, domain, email, Express, then the rest
  local d="$1"
  shift
  with_tty "" "example.com" "me@example.com" "" "$@"
  EXTRA_ENV+=(TERM=xterm STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$d"
}

t_dns_screen_ok_shows_a_step_and_no_question() {
  echo "$SERVER" >"$STUB_DIR/addrs"
  dns_point "$SERVER"
  screens_install "$SB/s1"
  assert_rc 0
  assert_contains "$ERR" "Domain example.com points at this server"
  assert_not_contains "$ERR" "Check again"
  assert_contains "$ERR" "Statter has been successfully installed"
}

t_dns_screen_mismatch_enter_checks_again_then_continue() {
  local screen
  echo "$SERVER" >"$STUB_DIR/addrs"
  dns_point "$OTHER"
  # Enter = Check again (the default), then up twice: Continue anyway.
  screens_install "$SB/s2" "" "kk"
  assert_rc 0
  screen="$(plain "$ERR")"
  assert_contains "$screen" "Validating domain"
  assert_contains "$screen" "! example.com: $OTHER, not this server"
  assert_contains "$screen" "This server: $SERVER"
  assert_contains "$screen" "  A example.com $SERVER"
  assert_contains "$screen" "Continue anyway"
  assert_contains "$screen" "Check again"
  assert_eq 2 "$(dig_checks)" "Enter checked again"
  assert_contains "$screen" "Domain example.com does not point at this server yet"
  assert_file_exists "$SB/s2/.env"
  assert_contains "$OUT$ERR" "does not point at this server yet: certificates are issued once it does"
}

t_dns_screen_mismatch_default_is_check_again() {
  echo "$SERVER" >"$STUB_DIR/addrs"
  dns_point "$OTHER"
  screens_install "$SB/s3" "k"
  assert_rc 1
  # The first drawing marks the default.
  assert_contains "$(plain "$ERR" | grep -E '^ *(●|\(\*\)) (Continue anyway|Stop|Check again)' | head -n 1)" "Check again"
}

t_dns_screen_mismatch_stop_writes_nothing() {
  echo "$SERVER" >"$STUB_DIR/addrs"
  : >"$STUB_DIR/dns.example.com"
  : >"$STUB_DIR/dns.status.example.com"
  # Up once from "Check again": Stop.
  screens_install "$SB/s4" "k"
  assert_rc 1
  assert_contains "$(plain "$ERR")" "example.com: no A/AAAA record"
  assert_contains "$(flat "$ERR")" "stopped: nothing was installed. Point example.com and status.example.com at this server"
  assert_file_missing "$SB/s4/.env"
}

t_dns_text_questions_on_a_dumb_terminal() {
  echo "$SERVER" >"$STUB_DIR/addrs"
  dns_point "$OTHER"
  EXTRA_ENV+=(TERM=dumb STATTER_SKIP_DOCKER=1)
  with_tty "" "c"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/t1" --domain example.com --admin-email me@example.com
  assert_rc 0
  has_esc "$OUT$ERR" && fail "escape codes on a dumb terminal"
  assert_contains "$ERR" "[c] continue anyway, [s] stop, Enter = check again"
  assert_eq 2 "$(dig_checks)"
  assert_file_exists "$SB/t1/.env"
  : >"$STUB_DIR/dig.calls"
  with_tty "s"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/t2" --domain example.com --admin-email me@example.com
  assert_rc 1
  assert_contains "$ERR" "stopped: nothing was installed"
  assert_file_missing "$SB/t2/.env"
  # The terminal input ends: the same as without one, a warning.
  with_tty ""
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/t3" --domain example.com --admin-email me@example.com
  assert_rc 0
  assert_contains "$ERR" "does not point at this server yet"
}

t_dns_without_a_lookup_tool_is_a_warning() {
  local t
  # A PATH with the tools the check needs, but no dig, host or getent.
  mkdir -p "$SB/nodns"
  for t in tr grep awk sed; do ln -s "$(command -v "$t")" "$SB/nodns/$t"; done
  cp "$SB/stubs/ip" "$SB/nodns/"
  echo "$SERVER" >"$STUB_DIR/addrs"
  tui_fn ". '$SCRIPTS_DIR/lib/selfhosted-common.sh'; LIB_LOADED=true; DOMAIN=example.com
PATH='$SB/nodns'; statter_dns_addrs example.com; echo rc=\$?
validate_domain; echo done=\$?"
  assert_contains "$OUT" "rc=2"
  assert_contains "$OUT" "not checked: no dig, host or getent here"
  assert_contains "$ERR" "WARNING: Could not confirm that example.com and status.example.com point at this server (no dig, host or getent)"
  assert_contains "$OUT" "done=0"
}

t_dns_timeout_is_a_warning_and_the_install_goes_on() {
  echo "$SERVER" >"$STUB_DIR/addrs"
  : >"$STUB_DIR/dig-timeout"
  install_plain "$SB/d3"
  assert_rc 0
  assert_contains "$OUT" "the DNS resolver did not answer in time"
  assert_contains "$ERR" "(the resolver did not answer)"
  assert_file_exists "$SB/d3/.env"
}

t_dns_behind_nat_cannot_compare_and_does_not_ask() {
  echo 10.0.0.4 >"$STUB_DIR/addrs"
  dns_point "$OTHER"
  screens_install "$SB/s5" ""
  assert_rc 0
  assert_contains "$(plain "$ERR")" "Before we start"
  assert_contains "$(plain "$ERR" | tr -s ' \n' '  ')" "only private addresses, e.g. behind NAT"
  assert_not_contains "$ERR" "Check again"
}

t_dns_is_skipped_for_localhost_and_ip_addresses() {
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/l1" --no-bootstrap-admin
  assert_rc 0
  assert_not_contains "$OUT$ERR" "Validating domain"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/l2" --domain 10.0.0.5 --admin-email me@example.com
  assert_rc 0
  assert_not_contains "$OUT$ERR" "Validating domain"
  assert_eq 0 "$(dig_checks)"
}

t_dns_behind_a_proxy_is_soft() {
  # Pointing at the proxy is right there; only a missing record is said.
  dns_point "$OTHER"
  install_plain "$SB/p1" --behind-proxy --trusted-proxies 172.16.0.0/12
  assert_rc 0
  assert_contains "$OUT" "example.com: $OTHER (your proxy; not compared)"
  assert_not_contains "$ERR" "DNS"
  rm -f "$STUB_DIR/dns.example.com" "$STUB_DIR/dns.status.example.com"
  install_plain "$SB/p2" --behind-proxy --trusted-proxies 172.16.0.0/12
  assert_rc 0
  assert_contains "$ERR" "does not resolve yet: point both at your reverse proxy"
}

t_dns_dry_run_only_says_it_would_check() {
  run "$BASH" "$SCRIPTS_DIR/install.sh" --dry-run --yes --dir "$SB/dr" --domain example.com --admin-email me@example.com --version 0.0.0
  assert_rc 0
  assert_eq 0 "$(dig_checks)"
}

t_dns_helpers_keep_addresses_only() {
  printf '%s\n' "A $SERVER" "AAAA 2001:DB8::7" >"$STUB_DIR/dns.example.com"
  printf '%s\n' "A cname.example.net." "A $SERVER" >"$STUB_DIR/dns.www.example.com"
  tui_fn ". '$SCRIPTS_DIR/lib/selfhosted-common.sh'
statter_dns_addrs example.com | tr '\n' ' '; echo
statter_dns_addrs www.example.com | tr '\n' ' '; echo
for a in 10.1.2.3 172.20.0.1 192.168.1.1 100.64.0.1 169.254.169.254 fe80::1 fd00::1 $SERVER 2001:db8::7 172.32.0.1; do statter_public_addr \$a && printf 'pub:%s ' \$a; done; echo"
  assert_contains "$OUT" "$SERVER 2001:db8::7 "
  assert_contains "$OUT" "
$SERVER 
"
  assert_contains "$OUT" "pub:$SERVER pub:2001:db8::7 pub:172.32.0.1 "
}

t_dns_screen_fits_120_and_70_columns() {
  local cols
  echo "$SERVER" >"$STUB_DIR/addrs"
  dns_point "$OTHER"
  for cols in 120 70 55; do
    tui_screen "$cols" 40 ". '$SCRIPTS_DIR/lib/selfhosted-common.sh'; DOMAIN=example.com; BEHIND_PROXY=false
dns_check; TUI_INFO=\"\$(dns_info)\"; tui_info_pre; printf '%s' \"\$TUI_BUF\""
    assert_contains "$OUT" "Validating domain"
    assert_contains "$OUT" "A status.example.com $SERVER"
    [ "$(max_line_width "$OUT")" -le "$cols" ] || fail "wider than $cols columns"
  done
}

# ---- Docker -------------------------------------------------------------------------------------

# docker_fixture: no docker until the fake get-docker.sh ran; it runs as root.
docker_fixture() {
  printf '%s' "
have() { if [ \"\$1\" = docker ]; then [ -f '$SB/docker-installed' ]; return; fi; command -v \"\$1\" >/dev/null 2>&1; }
id() { if [ \"\${1:-}\" = -u ]; then echo \${FAKE_UID:-0}; else command id \"\$@\"; fi; }
fetch() { cp '$SB/get-docker.sh' \"\$2\"; }
docker_enabled() { return 0; }
WORK_DIR='$SB/w'; mkdir -p '$SB/w'; TUI_LOG='$SB/w/install.log'; : >'$SB/w/install.log'
TUI_CAPTURE=true; STATTER_TTY=x; exec 3<'$SB/keys'
"
}

t_docker_missing_screen_stops_by_default() {
  printf 'touch %s/docker-installed\n' "$SB" >"$SB/get-docker.sh"
  keys ""
  tui_screen 120 40 "$(docker_fixture)
check_docker; echo checked"
  assert_rc 1
  assert_contains "$OUT" "Docker is not installed"
  assert_contains "$OUT" "https://get.docker.com"
  assert_contains "$(flat "$OUT")" "run as root with sh (never through eval)"
  assert_contains "$(marked "$OUT")" "Stop"
  assert_contains "$ERR" "stopped: docker is not installed"
  assert_file_missing "$SB/docker-installed" "nothing ran"
  assert_not_contains "$OUT" "checked"
}

t_docker_missing_screen_installs_on_request() {
  printf 'echo fake-docker-installer-ran\ntouch %s/docker-installed\n' "$SB" >"$SB/get-docker.sh"
  keys "k"
  tui_screen 120 40 "$(docker_fixture)
check_docker; echo checked=\$?; printf '%s' \"\$TUI_DONE_TEXT\""
  assert_rc 0
  assert_contains "$OUT" "|Docker installed|"
  assert_contains "$OUT" "checked=0"
  assert_file_exists "$SB/docker-installed"
  assert_contains "$OUT" "fake-docker-installer-ran" "the installer's output is kept for the log"
}

t_docker_install_failure_shows_the_error() {
  printf 'echo "E: Unable to locate package docker-ce"\nexit 3\n' >"$SB/get-docker.sh"
  keys "k"
  tui_screen 120 40 "$(docker_fixture)
check_docker; echo checked"
  assert_rc 1
  assert_contains "$ERR" "installing Docker failed"
  assert_contains "$OUT" "Unable to locate package docker-ce"
  assert_not_contains "$OUT" "checked"
}

t_docker_install_needs_root() {
  printf 'touch %s/docker-installed\n' "$SB" >"$SB/get-docker.sh"
  keys "k"
  EXTRA_ENV+=(FAKE_UID=1000)
  tui_screen 120 40 "$(docker_fixture)
check_docker"
  assert_rc 1
  assert_contains "$(plain "$OUT" | tr -s ' \n' '  ')" "Installing Docker needs root"
  assert_contains "$ERR" "installing Docker needs root: re-run the installer with sudo"
  assert_file_missing "$SB/docker-installed"
}

t_docker_plain_question_is_unchanged() {
  printf 'touch %s/docker-installed\n' "$SB" >"$SB/get-docker.sh"
  keys ""
  tui_fn "$(docker_fixture | sed 's/^TUI_CAPTURE=true; //')
TUI_CAPTURE=false; TTY_OK=true; check_docker"
  assert_rc 1
  assert_contains "$ERR" "Docker is not installed. Install it with the official script from https://get.docker.com? [y/N]"
  assert_contains "$ERR" "ERROR: docker is not installed. Install it (https://docs.docker.com/engine/install/) or re-run with --install-docker"
  has_esc "$OUT$ERR" && fail "escape codes in the plain question"
  return 0
}

t_docker_old_compose_screen() {
  : >"$SB/docker-installed"
  stub_out version "2.17.0"
  # Enter = Check again (still old), then down: Stop.
  keys "" "j"
  tui_screen 120 40 "$(docker_fixture)
check_docker"
  assert_rc 1
  assert_contains "$OUT" "Docker Compose is too old"
  assert_contains "$OUT" "Compose 2.17.0; Statter needs 2.20.2 or newer"
  # The screen, the same screen after "Check again", and its redraw after "j".
  assert_eq 3 "$(printf '%s\n' "$OUT" | grep -c 'Docker Compose is too old')" "checked again once"
  assert_contains "$ERR" "stopped: docker compose 2.17.0 is too old"
}

t_docker_daemon_not_running_and_no_permission() {
  : >"$SB/docker-installed"
  stub_rc info 1
  stub_err info "Cannot connect to the Docker daemon at unix:///var/run/docker.sock. Is the docker daemon running?"
  keys "j"
  tui_screen 120 40 "$(docker_fixture)
check_docker"
  assert_rc 1
  assert_contains "$OUT" "The Docker daemon is not running"
  assert_contains "$OUT" "sudo systemctl enable --now docker"
  assert_contains "$(marked "$OUT")" "Check again"
  stub_err info "permission denied while trying to connect to the Docker daemon socket at unix:///var/run/docker.sock"
  tui_screen 120 40 "$(docker_fixture)
check_docker"
  assert_rc 1
  assert_contains "$OUT" "Docker refuses this user"
  assert_contains "$OUT" "sudo usermod -aG docker \$USER"
  # Plain text keeps the old message.
  tui_fn "check_docker"
  assert_rc 1
  assert_contains "$ERR" "ERROR: cannot talk to the Docker daemon. Is it running? Are you root or in the 'docker' group?"
}

# ---- upgrade ------------------------------------------------------------------------------------

# upgrade <args...>: install.sh upgrade of the sandbox installation from a local "release" (fetch
# copies), on any OS.
upgrade() {
  make_lib
  make_release "$SB/rel"
  . "$STATTER_HOME/lib/selfhosted-common.sh"
  statter_env_set "$ENV_F" STATTER_VERSION 1.2.0
  cat >"$SB/upgrade.sh" <<SCRIPT
. "$SB/install-lib.sh"
fetch() { f="\$(basename "\$1")"; [ -f "$SB/rel/\$f" ] || return 1; cp "$SB/rel/\$f" "\$2"; }
check_platform() { :; }
STATTER_RELEASE_BASE=https://example.invalid
install_main upgrade --dir "$STATTER_HOME" --version 1.3.0 "\$@"
SCRIPT
  run "$BASH" "$SB/upgrade.sh" "$@"
}

t_upgrade_screens_show_was_and_new_then_upgrade() {
  healthy_ps
  stub_out inspect true
  # Intro: Enter (Upgrade); backup question: Enter (Yes).
  with_tty "" ""
  EXTRA_ENV+=(TERM=xterm STATTER_WAIT_TIMEOUT=20)
  upgrade
  assert_rc 0
  local screen
  screen="$(plain "$ERR")"
  assert_contains "$screen" "Upgrade Statter"
  assert_contains "$screen" "Installed  1.2.0"
  assert_contains "$screen" "New        1.3.0"
  assert_contains "$screen" "database migrations"
  assert_contains "$screen" "Upgrade from 1.2.0 to 1.3.0?"
  assert_contains "$screen" "Back up the database to"
  assert_contains "$screen" "Database backed up"
  assert_contains "$screen" "Release 1.3.0 downloaded and verified"
  assert_contains "$screen" "Images pulled"
  assert_contains "$screen" "Services are healthy"
  assert_contains "$screen" "Statter was upgraded to 1.3.0"
  assert_contains "$screen" "1.2.0 -> 1.3.0"
  assert_contains "$screen" "Updated: docker-compose.yml, Caddyfile.selfhosted"
  assert_contains "$OUT" "Upgraded 1.2.0 -> 1.3.0."
  assert_contains "$OUT" "Database backup: $STATTER_HOME/backup-"
  has_esc "$OUT" && fail "escape codes in the text after the screens"
  assert_env STATTER_VERSION 1.3.0
  assert_log "STDIN exec|exec -T database sh -c"
  assert_log "manifest inspect ghcr.io/.*/statter-api:1.3.0"
  assert_log "--progress json pull"
  assert_log "up -d --no-build"
}

t_upgrade_screens_cancel_changes_nothing() {
  with_tty "j"
  EXTRA_ENV+=(TERM=xterm)
  upgrade
  assert_rc 0
  assert_contains "$OUT" "Nothing was changed: Statter stays at 1.2.0."
  assert_env STATTER_VERSION 1.2.0
  assert_no_log "pull"
}

t_upgrade_screens_no_to_the_backup_goes_on_without_one() {
  healthy_ps
  stub_out inspect true
  with_tty "" "j"
  EXTRA_ENV+=(TERM=xterm STATTER_WAIT_TIMEOUT=20)
  upgrade
  assert_rc 0
  assert_contains "$(plain "$ERR")" "Upgrade without a backup."
  assert_contains "$(plain "$ERR")" "No database backup made"
  assert_no_log "exec -T database"
  assert_contains "$ERR" "WARNING: no backup; make sure you have one"
  assert_env STATTER_VERSION 1.3.0
}

t_upgrade_screens_external_database_without_a_backup_stops() {
  . "$STATTER_HOME/lib/selfhosted-common.sh"
  statter_env_set "$ENV_F" DATABASE_URL "postgres://statter:Secr3tPw@db.example.com:5432/statter"
  cp "$STATTER_HOME/docker-compose.yml" "$SB/compose.before"
  with_tty "" ""
  EXTRA_ENV+=(TERM=xterm)
  upgrade
  assert_rc 1
  assert_contains "$(plain "$ERR")" "External database: no backup is made here"
  assert_contains "$(plain "$ERR")" "Do you have a recent backup of the external database?"
  assert_contains "$ERR" "stopped: back up the external database first"
  assert_env STATTER_VERSION 1.2.0
  assert_no_log "pull"
  assert_not_contains "$OUT$ERR" "Secr3tPw"
}

t_upgrade_screens_failed_start_shows_the_culprit_and_the_way_back() {
  stub_rc up 1
  stub_err up "dependency failed to start: container statter-selfhosted-api-1 is unhealthy"
  printf '%s\n' 'database|running|healthy|0' 'api|running|unhealthy|0' >"$STUB_DIR/out.ps-format.1"
  printf '%s\n' 'api-1  | QueryFailedError: column "x" does not exist' >"$STUB_DIR/out.logs"
  with_tty "" ""
  EXTRA_ENV+=(TERM=xterm)
  upgrade --no-backup
  assert_rc 1
  local screen
  screen="$(plain "$ERR" | tr -s ' \n' '  ')"
  assert_contains "$screen" "Restarting services failed"
  assert_contains "$screen" "Last lines of: docker compose logs api"
  assert_contains "$screen" 'column "x" does not exist'
  assert_contains "$screen" "To go back: set STATTER_VERSION=1.2.0 in .env"
}

t_upgrade_architecture_missing_from_the_release_says_so() {
  local other=amd64
  [ "$(uname -m)" = x86_64 ] && other=arm64
  stub_out manifest "{\"manifests\": [{\"platform\": {\"architecture\": \"$other\", \"os\": \"linux\"}}]}"
  upgrade --yes --no-backup
  assert_rc 1
  assert_contains "$ERR" "publishes no images for linux/"
  assert_contains "$ERR" "(only: $other)"
  assert_no_log " pull"
  # A pull that fails for another reason names the architecture as something to check.
  rm -f "$STUB_DIR/out.manifest"
  stub_rc pull 1
  upgrade --yes --no-backup
  assert_rc 1
  assert_contains "$ERR" "Check that the release publishes images for linux/"
}

t_upgrade_plain_text_has_no_escape_codes() {
  upgrade --no-backup
  assert_rc 0
  has_esc "$OUT$ERR" && fail "escape codes without a terminal"
  assert_contains "$OUT" "Upgraded 1.2.0 -> 1.3.0."
  assert_not_contains "$OUT$ERR" "Upgrade Statter"
}

t_upgrade_local_screens_rebuild() {
  cp "$TESTS_DIR/fixtures/compose-build.plain" "$STUB_DIR/progress.build-plain"
  healthy_ps
  stub_out inspect true
  with_tty "" ""
  EXTRA_ENV+=(TERM=xterm STATTER_WAIT_TIMEOUT=20)
  run "$BASH" "$SCRIPTS_DIR/install.sh" upgrade --local --dir "$STATTER_HOME"
  assert_rc 0
  assert_contains "$(plain "$ERR")" "Installed  local build"
  assert_contains "$(plain "$ERR")" "Images built"
  assert_contains "$(plain "$ERR")" "Statter was rebuilt from the clone and restarted."
  assert_log "--progress plain build$"
  assert_log "up -d --no-build"
}

# ---- status -------------------------------------------------------------------------------------

status_ps() {
  printf '%s\n' 'api|running|healthy|0|Up 2 hours (healthy)' 'caddy|running||0|Up 2 hours' \
    'worker|restarting||1|Restarting (1) 5 seconds ago' 'migrate|exited||0|Exited (0) 2 hours ago' >"$STUB_DIR/out.ps-format.1"
}

t_status_screen_then_the_text() {
  status_ps
  with_tty ""
  EXTRA_ENV+=(TERM=xterm)
  run "$BASH" "$SCRIPTS_DIR/install.sh" status --local --dir "$STATTER_HOME"
  assert_rc 0
  local screen
  screen="$(plain "$ERR")"
  assert_contains "$screen" "Statter is running, but not every service is healthy"
  assert_contains "$screen" "SERVICE"
  assert_contains "$screen" "Up 2 hours"
  assert_contains "$screen" "restarting"
  assert_contains "$screen" "Address   http://localhost:7828"
  assert_contains "$screen" "Database  bundled"
  assert_contains "$screen" "No database backup here yet"
  assert_contains "$screen" "Enter: exit"
  assert_not_contains "$screen" "$(env_value POSTGRES_PASSWORD)"
  # Then the usual text, without escape codes.
  assert_contains "$OUT" "Directory:  $STATTER_HOME"
  has_esc "$OUT" && fail "escape codes in the text"
  return 0
}

t_status_text_format_is_unchanged() {
  run "$BASH" "$SCRIPTS_DIR/install.sh" status --local --dir "$STATTER_HOME"
  assert_rc 0
  has_esc "$OUT$ERR" && fail "escape codes"
  assert_eq "Directory:  $STATTER_HOME
Version:    local build
Dashboard:  http://localhost:7828
Proxy:      direct (Caddy faces the internet)
Database:   bundled
Redis:      bundled
stubcid" "$OUT"
}

t_status_screen_fits_120_70_and_55_columns() {
  local cols
  status_ps
  for cols in 120 70 55; do
    tui_screen "$cols" 40 "LOCAL=true; DIR='$STATTER_HOME'; ENV_FILE='$ENV_F'; COMPOSE_FILE='$STATTER_HOME/docker-compose.yml'; PROJECT_DIR='$STATTER_HOME'
status_build \"\$(status_rows)\"; printf '%s' \"\$TUI_BUF\""
    assert_contains "$OUT" "worker"
    [ "$(max_line_width "$OUT")" -le "$cols" ] || fail "wider than $cols columns: $(max_line_width "$OUT")"
  done
}

# ---- forget-admin-password ----------------------------------------------------------------------

admin_env() {
  . "$STATTER_HOME/lib/selfhosted-common.sh"
  statter_env_set "$ENV_F" BOOTSTRAP_ADMIN_EMAIL me@example.com
  statter_env_set "$ENV_F" BOOTSTRAP_ADMIN_PASSWORD 0123456789abcdef0123456789abcdef
}
forget() { run "$BASH" "$SCRIPTS_DIR/install.sh" forget-admin-password --local --dir "$STATTER_HOME" "$@"; }

t_forget_with_the_account_removes_without_asking() {
  admin_env
  stub_out cli-list-admins "$(printf 'Me@Example.com\tadmin\ttrue')"
  forget
  assert_rc 0
  assert_contains "$OUT" "Account me@example.com exists (administrator)."
  assert_env BOOTSTRAP_ADMIN_PASSWORD ""
  assert_eq "me@example.com" "$(env_value BOOTSTRAP_ADMIN_EMAIL)"
  assert_log "exec -T api node apps/api/dist/cli.js list-admins"
  assert_log "up -d api"
}

t_forget_without_the_account_refuses_without_a_terminal() {
  admin_env
  stub_out cli-list-admins "$(printf 'other@example.com\tadmin\ttrue')"
  forget
  assert_rc 1
  assert_contains "$OUT" "No account me@example.com yet"
  assert_contains "$OUT" "Administrators there are: other@example.com"
  assert_contains "$ERR" "does not exist yet, so its password stays in .env"
  assert_env BOOTSTRAP_ADMIN_PASSWORD 0123456789abcdef0123456789abcdef
  assert_no_log "up -d api"
}

t_forget_with_the_database_down_refuses_without_a_terminal() {
  admin_env
  stub_rc cli-list-admins 1
  stub_err cli-list-admins "Failed to connect to the database: ECONNREFUSED"
  forget
  assert_rc 1
  assert_contains "$ERR" "could not check whether the account me@example.com exists"
  assert_contains "$ERR" "ECONNREFUSED"
  assert_contains "$ERR" "only removed once the account is known to exist"
  assert_env BOOTSTRAP_ADMIN_PASSWORD 0123456789abcdef0123456789abcdef
}

t_forget_with_yes_skips_the_check_and_warns() {
  admin_env
  forget --yes
  assert_rc 0
  assert_contains "$ERR" "WARNING: --yes: removing BOOTSTRAP_ADMIN_PASSWORD without checking that the account me@example.com exists"
  assert_contains "$ERR" "put a new BOOTSTRAP_ADMIN_PASSWORD"
  assert_no_log "list-admins"
  assert_env BOOTSTRAP_ADMIN_PASSWORD ""
}

t_forget_text_terminal_defaults_to_keep_when_there_is_no_account() {
  admin_env
  stub_out cli-list-admins ""
  EXTRA_ENV+=(TERM=dumb)
  with_tty ""
  forget
  assert_rc 1
  assert_contains "$ERR" "Remove the password anyway? Nobody could sign in with it then. [y/N]"
  assert_contains "$ERR" "kept the password"
  has_esc "$OUT$ERR" && fail "escape codes on a dumb terminal"
  assert_env BOOTSTRAP_ADMIN_PASSWORD 0123456789abcdef0123456789abcdef
}

t_forget_screens_account_exists_enter_removes() {
  admin_env
  stub_out cli-list-admins "$(printf 'me@example.com\tadmin\ttrue')"
  healthy_ps
  EXTRA_ENV+=(TERM=xterm STATTER_WAIT_TIMEOUT=20)
  with_tty "" ""
  forget
  assert_rc 0
  local screen
  screen="$(plain "$ERR")"
  assert_contains "$screen" "Account me@example.com exists"
  assert_contains "$(marked "$ERR")" "Remove the password"
  assert_contains "$screen" "Removed BOOTSTRAP_ADMIN_PASSWORD from .env"
  assert_contains "$screen" "api recreated without the password"
  assert_contains "$screen" "The administrator password is no longer in .env."
  assert_not_contains "$screen" "0123456789abcdef0123456789abcdef"
  assert_env BOOTSTRAP_ADMIN_PASSWORD ""
  assert_contains "$OUT" "Removed BOOTSTRAP_ADMIN_PASSWORD"
}

t_forget_screens_no_account_enter_keeps_it() {
  admin_env
  stub_out cli-list-admins ""
  EXTRA_ENV+=(TERM=xterm)
  with_tty ""
  forget
  assert_rc 0
  assert_contains "$(plain "$ERR")" "No account me@example.com yet"
  assert_contains "$(plain "$ERR" | tr -s ' \n' '  ')" "Removed now, nobody can sign in with it"
  assert_contains "$(marked "$ERR")" "Not yet"
  assert_contains "$OUT" "Nothing was changed: BOOTSTRAP_ADMIN_PASSWORD stays"
  assert_env BOOTSTRAP_ADMIN_PASSWORD 0123456789abcdef0123456789abcdef
  assert_no_log "up -d api"
}

t_forget_screens_database_down_says_why() {
  admin_env
  stub_rc cli-list-admins 1
  stub_err cli-list-admins "Failed to connect to the database: ECONNREFUSED"
  EXTRA_ENV+=(TERM=xterm)
  with_tty ""
  forget
  assert_rc 0
  assert_contains "$(plain "$ERR")" "Could not check whether the account exists"
  assert_contains "$(plain "$ERR" | tr -s ' \n' '  ')" "ECONNREFUSED"
  assert_env BOOTSTRAP_ADMIN_PASSWORD 0123456789abcdef0123456789abcdef
}

run_tests
