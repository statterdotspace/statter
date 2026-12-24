#!/usr/bin/env bash
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

# stage + place with fetch replaced by a copy from the release directory (no network).
stage_and_place() { # <release dir>
  cat >"$SB/stage.sh" <<SCRIPT
. "$SB/install-lib.sh"
set +e +u
trap - EXIT
fetch() { f="\$(basename "\$1")"; [ -f "$1/\$f" ] || return 1; cp "$1/\$f" "\$2"; }
DIR="$SB/target"; WORK_DIR="$SB/work"; VERSION=0.0.0; STATTER_RELEASE_BASE=https://example.invalid
mkdir -p "\$DIR"
stage_release || exit 7
place_release
link_cli
echo "HINT=\$CLI_HINT"
SCRIPT
  run "$BASH" "$SB/stage.sh"
}

t_help_still_works() {
  run "$BASH" "$STATTER_HOME/install.sh" --help
  assert_rc 0
  assert_contains "$OUT" "Usage: install.sh"
  assert_contains "$OUT" "STATTER_BIN_DIR"
}

t_dry_run_creates_nothing() {
  run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --domain example.com --admin-email me@example.com --dir "$SB/fresh/inst" --version 0.0.0
  assert_rc 0
  assert_contains "$OUT" "[dry-run]"
  assert_contains "$OUT" "link the 'statter' command"
  assert_file_missing "$SB/fresh"
  assert_eq "" "$(find "$H_HOME" "$STATTER_BIN_DIR" -mindepth 1 | head -n 1)" "nothing in HOME or the bin directory"
}

t_dry_run_through_the_statter_command() {
  st install --dry-run --yes --domain example.com --admin-email me@example.com --dir "$SB/fresh/inst" --version 0.0.0
  assert_rc 0
  assert_contains "$OUT" "[dry-run]"
  assert_file_missing "$SB/fresh"
}

t_stage_and_place_install_the_command_and_link_it() {
  make_lib
  make_release "$SB/rel"
  stage_and_place "$SB/rel"
  assert_rc 0
  assert_contains "$OUT" "HINT=statter"
  assert_file_mode 755 "$SB/target/statter.sh"
  for m in core api config domain license admin; do
    assert_file_exists "$SB/target/lib/cli-$m.sh"
    assert_file_mode 644 "$SB/target/lib/cli-$m.sh"
  done
  assert_eq "$SB/target/statter.sh" "$(readlink "$STATTER_BIN_DIR/statter")"
  assert_contains "$OUT" "Checksums verified"
}

t_a_tampered_command_file_stops_the_install() {
  make_lib
  make_release "$SB/rel"
  printf '\n# tampered\n' >>"$SB/rel/cli-config.sh"
  stage_and_place "$SB/rel"
  assert_rc 1
  assert_contains "$ERR" "checksum mismatch for cli-config.sh"
  assert_file_missing "$SB/target/statter.sh"
}

t_a_release_without_sha256sums_or_with_an_unlisted_file_is_refused() {
  make_lib
  make_release "$SB/rel"
  grep -v ' install-env.sh$' "$SB/rel/SHA256SUMS" >"$SB/sums" && mv "$SB/sums" "$SB/rel/SHA256SUMS"
  stage_and_place "$SB/rel"
  assert_rc 1
  assert_contains "$ERR" "install-env.sh is not listed in SHA256SUMS; refusing to install"
  assert_file_missing "$SB/target/install.sh"
  rm -f "$SB/rel/SHA256SUMS"
  rm -rf "$SB/work"
  stage_and_place "$SB/rel"
  assert_rc 1
  assert_contains "$ERR" "could not download https://example.invalid/v0.0.0/SHA256SUMS"
  assert_file_missing "$SB/target/install.sh"
}

# ---- install.sh alone (curl | bash): the modules come from the release -------------------------

# release_server <dir>: curl of the sandbox serves the files of <dir> by name and logs each one;
# "latest" redirects to v0.0.0.
release_server() {
  cat >"$SB/stubs/curl" <<STUB
#!/usr/bin/env bash
out=""; url=""; prev=""; effective=false
for a in "\$@"; do
  [ "\$prev" = -o ] && out="\$a"
  [ "\$prev" = -w ] && effective=true
  prev="\$a"; url="\$a"
done
if [ "\$effective" = true ]; then printf 'https://github.com/statterdotspace/statter/releases/tag/v0.0.0'; exit 0; fi
f="\$(basename "\$url")"
echo "\$url" >>"$STUB_DIR/served"
[ -f "$1/\$f" ] || exit 22
cp "$1/\$f" "\$out"
STUB
  chmod 755 "$SB/stubs/curl"
}

t_bootstrap_without_a_clone_fetches_and_verifies_its_modules() {
  make_release "$SB/rel"
  release_server "$SB/rel"
  mkdir -p "$SB/solo"
  cp "$SCRIPTS_DIR/install.sh" "$SB/solo/install.sh"
  EXTRA_ENV+=(STATTER_RELEASE_BASE=https://example.invalid)
  run "$BASH" "$SB/solo/install.sh" --dry-run --yes --domain example.com --admin-email me@example.com --dir "$SB/fresh/inst" --version 0.0.0
  assert_rc 0
  assert_contains "$OUT" "Fetching the installer of Statter 0.0.0 from https://example.invalid"
  assert_contains "$OUT" "[dry-run]"
  assert_contains "$OUT" "link the 'statter' command"
  assert_contains "$(cat "$STUB_DIR/served")" "https://example.invalid/v0.0.0/SHA256SUMS"
  local m
  . "$SCRIPTS_DIR/lib/selfhosted-common.sh"
  for m in selfhosted-common.sh $STATTER_INSTALL_LIBS; do
    grep -qx "https://example.invalid/v0.0.0/$m" "$STUB_DIR/served" || fail "$m was not downloaded"
  done
  assert_file_missing "$SB/fresh"
  assert_eq "" "$(ls -A "$H_TMP")" "the downloaded modules are removed at the end"
  # Through a pipe, as curl | bash runs it; "latest" is looked up first.
  : >"$STUB_DIR/served"
  RUN_STDIN="$SB/solo/install.sh"
  run "$BASH" -s -- --dry-run --yes --dir "$SB/fresh/inst"
  assert_rc 0
  assert_contains "$OUT" "Fetching the installer of Statter 0.0.0"
  assert_contains "$OUT" "[dry-run]"
  assert_file_missing "$SB/fresh"
  # --help needs nothing from the release.
  : >"$STUB_DIR/served"
  run "$BASH" "$SB/solo/install.sh" --help
  assert_rc 0
  assert_contains "$OUT" "Usage: install.sh"
  assert_eq "" "$(cat "$STUB_DIR/served")" "nothing downloaded for --help"
}

t_bootstrap_refuses_a_module_that_does_not_match_sha256sums() {
  make_release "$SB/rel"
  release_server "$SB/rel"
  mkdir -p "$SB/solo"
  cp "$SCRIPTS_DIR/install.sh" "$SB/solo/install.sh"
  printf '\necho TAMPERED-CODE-RAN\n' >>"$SB/rel/install-tui.sh"
  EXTRA_ENV+=(STATTER_RELEASE_BASE=https://example.invalid)
  run "$BASH" "$SB/solo/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --version 0.0.0
  assert_rc 1
  assert_contains "$ERR" "checksum mismatch for install-tui.sh; refusing to install"
  assert_not_contains "$OUT$ERR" "TAMPERED-CODE-RAN"
  assert_not_contains "$OUT" "[dry-run]"
  # Not listed at all: refused the same way.
  make_release "$SB/rel"
  grep -v ' install-core.sh$' "$SB/rel/SHA256SUMS" >"$SB/sums" && mv "$SB/sums" "$SB/rel/SHA256SUMS"
  run "$BASH" "$SB/solo/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --version 0.0.0
  assert_rc 1
  assert_contains "$ERR" "install-core.sh is not listed in SHA256SUMS; refusing to install"
  assert_eq "" "$(ls -A "$H_TMP")" "nothing left in TMPDIR"
  # --local needs a clone.
  run "$BASH" "$SB/solo/install.sh" --local --dry-run
  assert_rc 1
  assert_contains "$ERR" "--local must run from a clone"
}

t_an_existing_regular_file_is_never_replaced() {
  make_lib
  make_release "$SB/rel"
  printf 'mine\n' >"$STATTER_BIN_DIR/statter"
  stage_and_place "$SB/rel"
  assert_rc 0
  assert_eq "mine" "$(cat "$STATTER_BIN_DIR/statter")"
  assert_contains "$ERR" "left alone"
}

t_an_unwritable_bin_directory_gets_a_hint() {
  [ "$(id -u)" -ne 0 ] || { echo "SKIP: root can write anywhere"; return 0; }
  make_lib
  make_release "$SB/rel"
  chmod 555 "$STATTER_BIN_DIR"
  stage_and_place "$SB/rel"
  chmod 755 "$STATTER_BIN_DIR"
  assert_rc 0
  assert_contains "$OUT" "sudo ln -sf $SB/target/statter.sh"
  assert_file_missing "$STATTER_BIN_DIR/statter"
}

t_installed_command_runs_from_the_target() {
  make_lib
  make_release "$SB/rel"
  stage_and_place "$SB/rel"
  cp "$ENV_F" "$SB/target/.env"
  cp "$STATTER_HOME/docker-compose.yml" "$SB/target/docker-compose.yml"
  NO_STATTER_HOME=1 run "$BASH" "$STATTER_BIN_DIR/statter" config get APP_DOMAIN
  assert_rc 0
  assert_eq "localhost" "$OUT"
}

# The sandbox .env comes from selfhosted-init.sh without a domain: the quick start.
t_quick_start_does_not_take_80_and_443() {
  assert_env HTTP_PORT 7828
  assert_env HTTPS_PORT 7829
  assert_env PUBLIC_PORT 7828
  assert_env APP_SCHEME http
}

t_init_port_flag_sets_the_three_ports() {
  . "$STATTER_HOME/lib/selfhosted-common.sh"
  run "$BASH" "$STATTER_HOME/selfhosted-init.sh" --output "$SB/o.env" --http-port 9100
  assert_rc 0
  assert_eq 9100 "$(statter_env_get "$SB/o.env" HTTP_PORT)"
  assert_eq 9101 "$(statter_env_get "$SB/o.env" HTTPS_PORT)"
  assert_eq 9100 "$(statter_env_get "$SB/o.env" PUBLIC_PORT)"
  assert_contains "$OUT" "http://localhost:9100"
}

t_init_with_a_domain_keeps_80_and_443() {
  . "$STATTER_HOME/lib/selfhosted-common.sh"
  run "$BASH" "$STATTER_HOME/selfhosted-init.sh" --output "$SB/o.env" --domain example.com
  assert_rc 0
  assert_eq 80 "$(statter_env_get "$SB/o.env" HTTP_PORT)"
  assert_eq 443 "$(statter_env_get "$SB/o.env" HTTPS_PORT)"
  assert_eq "" "$(statter_env_get "$SB/o.env" PUBLIC_PORT)"
  assert_eq 1 "$(grep -c '^PUBLIC_PORT=$' "$SB/o.env")"
}

t_init_refuses_a_port_with_a_domain_or_a_bad_port() {
  local p
  run "$BASH" "$STATTER_HOME/selfhosted-init.sh" --output "$SB/o.env" --domain example.com --http-port 9100
  assert_rc 2
  assert_contains "$ERR" "80 and 443"
  for p in 80 443 1023 65536 70000 abc "" 09100; do
    run "$BASH" "$STATTER_HOME/selfhosted-init.sh" --output "$SB/o.env" --http-port "$p"
    if [ -z "$p" ]; then assert_rc 0 "an empty --http-port means the default"; rm -f "$SB/o.env"; else assert_rc 2 "port [$p]"; fi
  done
  run "$BASH" "$STATTER_HOME/selfhosted-init.sh" --output "$SB/o.env" --http-port 9100 --https-port 9100
  assert_rc 2 "the same port twice"
  assert_file_missing "$SB/o.env"
}

t_init_https_port_is_independent() {
  . "$STATTER_HOME/lib/selfhosted-common.sh"
  run "$BASH" "$STATTER_HOME/selfhosted-init.sh" --output "$SB/o.env" --http-port 9100 --https-port 9443
  assert_rc 0
  assert_eq "9100 9443 9100" "$(statter_env_get "$SB/o.env" HTTP_PORT) $(statter_env_get "$SB/o.env" HTTPS_PORT) $(statter_env_get "$SB/o.env" PUBLIC_PORT)"
}

t_render_env_without_and_with_a_domain() {
  . "$STATTER_HOME/lib/selfhosted-common.sh"
  statter_render_env "$STATTER_HOME/.env.selfhosted.example" "$SB/a.env" "" "" "" "" ""
  assert_eq "7828 7829 7828" "$(statter_env_get "$SB/a.env" HTTP_PORT) $(statter_env_get "$SB/a.env" HTTPS_PORT) $(statter_env_get "$SB/a.env" PUBLIC_PORT)"
  statter_render_env "$STATTER_HOME/.env.selfhosted.example" "$SB/b.env" "" "" "" "" "" 8080
  assert_eq "8080 8081 8080" "$(statter_env_get "$SB/b.env" HTTP_PORT) $(statter_env_get "$SB/b.env" HTTPS_PORT) $(statter_env_get "$SB/b.env" PUBLIC_PORT)"
  statter_render_env "$STATTER_HOME/.env.selfhosted.example" "$SB/c.env" example.com "" "" "" "" 8080
  assert_eq "80 443 " "$(statter_env_get "$SB/c.env" HTTP_PORT) $(statter_env_get "$SB/c.env" HTTPS_PORT) $(statter_env_get "$SB/c.env" PUBLIC_PORT)" "a domain ignores the port"
  statter_render_env "$STATTER_HOME/.env.selfhosted.example" "$SB/d.env" "" "" "" "" "" 8080 9443
  assert_eq "8080 9443 8080" "$(statter_env_get "$SB/d.env" HTTP_PORT) $(statter_env_get "$SB/d.env" HTTPS_PORT) $(statter_env_get "$SB/d.env" PUBLIC_PORT)"
  statter_render_env "$STATTER_HOME/.env.selfhosted.example" "$SB/e.env" "" "" "" "" "" 65535
  assert_eq "65535 65534" "$(statter_env_get "$SB/e.env" HTTP_PORT) $(statter_env_get "$SB/e.env" HTTPS_PORT)" "no HTTPS port past 65535"
}

t_install_dry_run_reports_the_ports() {
  run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --version 0.0.0
  assert_rc 0
  assert_contains "$OUT" "HTTP_PORT=7828 HTTPS_PORT=7829 PUBLIC_PORT=7828"
  run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --version 0.0.0 --http-port 9100
  assert_rc 0
  assert_contains "$OUT" "HTTP_PORT=9100 HTTPS_PORT=9101 PUBLIC_PORT=9100"
  run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --version 0.0.0 --http-port 9100 --https-port 9443
  assert_rc 0
  assert_contains "$OUT" "HTTP_PORT=9100 HTTPS_PORT=9443 PUBLIC_PORT=9100"
  run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --version 0.0.0 --domain example.com --admin-email me@example.com
  assert_rc 0
  assert_contains "$OUT" "HTTP_PORT=80 HTTPS_PORT=443 PUBLIC_PORT="
  assert_file_missing "$SB/fresh"
}

t_install_refuses_a_bad_or_conflicting_port() {
  local p
  run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --http-port 9100 --domain example.com
  assert_rc 2
  assert_contains "$ERR" "80 and 443"
  for p in 80 443 70000 abc; do
    run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --http-port "$p"
    assert_rc 2 "port [$p]"
    run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --https-port "$p"
    assert_rc 2 "https port [$p]"
  done
  run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --http-port 9100 --https-port 9100
  assert_rc 2
  assert_contains "$ERR" "must differ"
  run "$BASH" "$STATTER_HOME/install.sh" --dry-run --yes --dir "$SB/fresh/inst" --port 9100
  assert_rc 2
  assert_contains "$ERR" "unknown argument: --port"
  assert_file_missing "$SB/fresh"
}

t_summary_points_to_the_web_ui_not_to_env_or_mail_setup() {
  make_lib
  cat >"$SB/summary.sh" <<SCRIPT
. "$SB/install-lib.sh"
set +e +u
trap - EXIT
LOCAL=true; DRY_RUN=false; DOMAIN=""; ADMIN_EMAIL=""; GENERATED_ADMIN_PASSWORD=""; WAIT_FAILED=false; PROBLEMS=0
ENV_FILE="$ENV_F"; COMPOSE_FILE="$STATTER_HOME/docker-compose.yml"; DIR="$STATTER_HOME"
summary
SCRIPT
  run "$BASH" "$SB/summary.sh"
  assert_rc 0
  assert_contains "$OUT" "Settings → Instance"
  assert_contains "$OUT" "sign in"
  assert_not_contains "$OUT" "mail setup"
  assert_not_contains "$OUT" "MAIL_DRIVER"
  assert_not_contains "$OUT" "SMTP_"
}

# ---- screens ----------------------------------------------------------------------------------

# tui_fn <code>: runs code with the helper functions of install.sh loaded.
tui_fn() {
  make_lib
  printf '. "%s"\nset +e +u\ntrap - EXIT\n%s\n' "$SB/install-lib.sh" "$1" >"$SB/fn.sh"
  run "$BASH" "$SB/fn.sh"
}

has_esc() { case "$1" in *$'\033'*) return 0 ;; esac; return 1; }

t_screen_validators() {
  tui_fn '
for d in example.com sub.example.com 10.0.0.1 localhost; do statter_valid_domain "$d" || echo "bad domain $d"; done
for d in "http://x.com" "x.com/path" "x.com:80" "-x.com" "x y" ""; do statter_valid_domain "$d" && echo "accepted domain [$d]"; done
for e in me@example.com a.b+c@mail.example.co; do statter_valid_email "$e" || echo "bad email $e"; done
for e in me@ me@example "@example.com" "me example.com"; do statter_valid_email "$e" && echo "accepted email [$e]"; done
for p in 1024 7828 65534 65535; do statter_valid_port "$p" || echo "bad port $p"; done
for p in 80 1023 65536 70000 abc ""; do statter_valid_port "$p" && echo "accepted port [$p]"; done
for v in latest 1.2.3 v1.2.3 1.0.0-rc.1; do tui_valid_version "$v" || echo "bad version $v"; done
for v in 1.2 x ""; do tui_valid_version "$v" && echo "accepted version [$v]"; done
tui_valid_dir /opt/statter || echo "bad dir"
tui_valid_dir relative && echo "accepted relative dir"
echo done'
  assert_rc 0
  assert_eq "done" "$OUT"
}

t_screen_menu_keys_move_and_stop_at_the_ends() {
  tui_fn '
echo "$(tui_menu_move down 0 2) $(tui_menu_move j 0 2) $(tui_menu_move down 1 2) $(tui_menu_move up 1 2) $(tui_menu_move k 1 2) $(tui_menu_move up 0 2) $(tui_menu_move x 1 2)"
echo "$(tui_decode_esc "[A") $(tui_decode_esc "[B") $(tui_decode_esc OA) $(tui_decode_esc OB) $(tui_decode_esc "[C") $(tui_decode_esc "[D") [$(tui_decode_esc "")]"'
  assert_rc 0
  assert_contains "$OUT" "1 1 1 0 0 0 1"
  assert_contains "$OUT" "up down up down right left [esc]"
}

t_screen_centering() {
  tui_fn 'echo "$(tui_pad_n 80 20) $(tui_pad_n 80 80) $(tui_pad_n 80 100) $(tui_pad_n 81 20) $(tui_pad_n 80 0)"'
  assert_rc 0
  assert_eq "30 0 0 30 40" "$OUT"
}

t_logo_is_ten_lines_of_twenty_columns() {
  tui_fn 'TUI_COLS=20; tui_logo; printf "%s" "$TUI_BUF"; echo "N=$TUI_N"'
  assert_rc 0
  assert_contains "$OUT" "N=10"
  assert_contains "$OUT" "#"
}

t_without_a_terminal_or_with_yes_the_output_has_no_escape_codes() {
  EXTRA_ENV+=(TERM=xterm STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/p1"
  assert_rc 0
  has_esc "$OUT$ERR" && fail "escape codes without a terminal"
  assert_contains "$OUT" "Statter is running."
  # --yes beats a terminal; TERM=dumb and --dry-run keep the plain text as well.
  with_tty "example.com" "me@example.com"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/p2"
  assert_rc 0
  has_esc "$OUT$ERR" && fail "escape codes with --yes"
  EXTRA_ENV+=(TERM=dumb)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/p3"
  assert_rc 0
  has_esc "$OUT$ERR" && fail "escape codes with TERM=dumb"
  assert_contains "$ERR" "Domain for Statter"
  EXTRA_ENV+=(TERM=xterm)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dry-run --dir "$SB/p4"
  assert_rc 0
  has_esc "$OUT$ERR" && fail "escape codes in a dry run"
  assert_file_missing "$SB/p4"
}

t_screens_collect_domain_and_email_then_install() {
  # Welcome, domain, email, Express; example.com has no records here: "Continue anyway" (up twice
  # from the default "Check again").
  with_tty "" "example.com" "me@example.com" "" "kk"
  EXTRA_ENV+=(TERM=xterm STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/s1"
  assert_rc 0
  assert_contains "$ERR" "Meet Statter Self-Hosted!"
  assert_contains "$ERR" "access Statter on"
  assert_contains "$ERR" "Email of the first administrator"
  assert_eq "example.com" "$(statter_env_get_of "$SB/s1/.env" APP_DOMAIN)"
  assert_eq "me@example.com" "$(statter_env_get_of "$SB/s1/.env" BOOTSTRAP_ADMIN_EMAIL)"
  assert_contains "$ERR" "Statter has been successfully installed"
}

t_screens_advanced_asks_for_the_port_and_skips_answered_screens() {
  # Welcome, no domain, Advanced (j then Enter), Reverse proxy: No (Enter), Network: Yes (k: up
  # from the default No), HTTP 9100, HTTPS default; Enter skips Storage, Workers and Database &
  # cache. --no-bootstrap-admin skips the email.
  with_tty "" "" "j" "" "k" "9100" "" "" "" ""
  EXTRA_ENV+=(TERM=xterm STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/s2" --no-bootstrap-admin
  assert_rc 0
  assert_eq "9100" "$(statter_env_get_of "$SB/s2/.env" HTTP_PORT)"
  assert_eq "9101" "$(statter_env_get_of "$SB/s2/.env" HTTPS_PORT)"
  assert_eq "bundled-db,bundled-redis" "$(statter_env_get_of "$SB/s2/.env" COMPOSE_PROFILES)"
  assert_eq "" "$(statter_env_get_of "$SB/s2/.env" AWS_S3_BUCKET)"
  assert_eq "" "$(statter_env_get_of "$SB/s2/.env" BOOTSTRAP_ADMIN_EMAIL)"
  assert_not_contains "$ERR" "Email of the first administrator" "--no-bootstrap-admin answers that screen"
}

t_screens_do_not_show_when_the_flags_answer_everything() {
  with_tty ""
  EXTRA_ENV+=(TERM=xterm STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/s3" --domain example.com --admin-email me@example.com
  assert_rc 0
  assert_not_contains "$ERR" "Meet Statter"
  has_esc "$OUT$ERR" && fail "escape codes although every answer came from flags"
  return 0
}

t_screens_exhausted_input_stops_instead_of_looping() {
  with_tty ""
  EXTRA_ENV+=(TERM=xterm STATTER_SKIP_DOCKER=1)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/s4"
  assert_rc 1
  assert_contains "$ERR" "terminal input was closed"
}

statter_env_get_of() { grep -E "^$2=" "$1" | tail -n 1 | cut -d= -f2-; }

# ---- install screen: pure helpers ---------------------------------------------------------------
# The fixtures under fixtures/ are real output of Docker Compose v2.39.1 (Docker Desktop, macOS):
# compose-pull.json from `docker compose --progress json pull` (nginx:1.27-alpine + busybox:1.36.1),
# compose-build.plain from `docker compose --progress plain build --no-cache` (two services, one
# Dockerfile); the *-partial files are their first lines, i.e. the log in the middle of the step.
FIX="$TESTS_DIR/fixtures"

t_tui_visible_width_ignores_colors_and_counts_characters() {
  tui_fn '
printf "%s " "$(tui_vis_width "abc")" "$(tui_vis_width "")" "$(tui_vis_width $'"'"'\033[1;32mok\033[0m'"'"')" \
  "$(tui_vis_width "a → b")" "$(tui_vis_width "█░█")" "$(tui_vis_width $'"'"'\033[38;5;33m██\033[90m░\033[0m 50%'"'"')"
echo
echo "$(tui_top_n 24 9) $(tui_top_n 40 28) $(tui_top_n 24 30) $(tui_top_n 25 10)"'
  assert_rc 0
  assert_contains "$OUT" "3 0 2 5 3 7 "
  assert_contains "$OUT" "5 4 0 5"
}

t_tui_block_lines_share_one_left_edge() {
  # Lines of different lengths in one block start in the same column; odd widths round down.
  tui_fn 'TUI_COLS=81; TUI_BUF=""; tui_put 21 0 "short"; tui_put 21 0 "a longer line here"; tui_add "" "centered"; printf "%s" "$TUI_BUF"'
  assert_rc 0
  assert_contains "$OUT" "$(printf "%30s%s" "" short)
$(printf "%30s%s" "" "a longer line here")
$(printf "%36s%s" "" centered)"
  # Narrower than the block: no negative padding.
  tui_fn 'TUI_COLS=30; TUI_BUF=""; tui_put 72 0 "x"; printf "[%s]" "$TUI_BUF"'
  assert_contains "$OUT" "[x"
}

t_tui_bar_mb_and_progress_row() {
  tui_fn '
TUI_FULL="#"; TUI_SHADE="-"
echo "[$(tui_bar 0 10)] [$(tui_bar 50 10)] [$(tui_bar 100 10)] [$(tui_bar 37 8)] [$(tui_bar 120 4)]"
echo "$(tui_mb 0) $(tui_mb 1785759) $(tui_mb 16025223) $(tui_mb 89700000)"
echo "[$(tui_pull_row web 8 pulling 50 8012611 16025223 10)]"
echo "[$(tui_pull_row database 8 done 100 0 0 10)]"
echo "[$(tui_pull_row api 8 pulling 45 37500000 89700000 0)]"
echo "[$(tui_pull_row api 3 error 10 1 2 4)]"'
  assert_rc 0
  assert_contains "$OUT" "[----------] [#####-----] [##########] [##------] [####]"
  assert_contains "$OUT" "0.0 1.8 16.0 89.7"
  assert_contains "$OUT" "[     web #####-----  50% (8.0/16.0) MB]"
  assert_contains "$OUT" "[database ########## 100%]"
  assert_contains "$OUT" "[     api  45% (37.5/89.7) MB]" "no bar at width 0"
  assert_contains "$OUT" "[api ---- failed]"
}

t_tui_parse_pull_reads_real_compose_json() {
  tui_fn "tui_parse_pull '$FIX/compose-pull.json'; echo ---; tui_parse_pull '$FIX/compose-pull-partial.json'; echo ---; tui_parse_pull /nonexistent; echo end"
  assert_rc 0
  # Complete: both pulled; web's bytes are the layers whose size docker reported (16.03 + 3.99 + 1.79 MB).
  assert_contains "$OUT" "web|done|100|21804011|21804011"
  assert_contains "$OUT" "box|done|100|0|0"
  # Partial: web at 6.29 of 16.03 MB plus the finished 1.79 MB layer; box already pulled.
  assert_contains "$OUT" "web|pulling|45|8077215|17810982"
  case "$OUT" in *"box|done|100|0|0
---
end") ;; *) fail "a missing log should give no rows" ;; esac
}

t_tui_parse_pull_marks_errors_and_skips() {
  printf '%s\n' '{"id":"api","text":"Pulling"}' '{"id":"web","text":"Skipped - No image to be pulled"}' \
    '{"id":"api","text":"Error","status":"pull access denied"}' 'not json at all' >"$SB/p.json"
  tui_fn "tui_parse_pull '$SB/p.json'"
  assert_rc 0
  assert_contains "$OUT" "api|error|0|0|0"
  assert_contains "$OUT" "web|skipped|100|0|0"
}

t_tui_parse_build_reads_real_buildkit_output() {
  tui_fn "tui_parse_build '$FIX/compose-build.plain' api web status; echo ---; tui_parse_build '$FIX/compose-build-partial.plain' api web status"
  assert_rc 0
  assert_contains "$OUT" "api|done|
web|done|
status|queued|
---"
  assert_contains "$OUT" "api|building|step 3/3
web|building|step 2/3
status|queued|"
}

t_tui_parse_build_marks_a_failed_step() {
  printf '%s\n' '#4 [api builder 2/7] RUN yarn install' '#4 ERROR: process "/bin/sh -c yarn install" did not complete' >"$SB/b.plain"
  tui_fn "tui_parse_build '$SB/b.plain' api web"
  assert_contains "$OUT" "api|error|"
  assert_contains "$OUT" "web|queued|"
}

t_tui_parse_ps_and_the_ready_rule() {
  tui_fn "
printf '%s\n' 'api|running|healthy|0' 'caddy|running||0' 'migrate|exited||0' 'web|running|starting|0' 'worker|exited||1' 'stubcid' '' 'bad line|x|y|z' | tui_parse_ps > '$SB/rows'
cat '$SB/rows'; echo ---
while IFS='|' read -r n s h c; do tui_ps_ready \"\$s\" \"\$h\" \"\$c\" && echo \"ready \$n\" || echo \"wait \$n\"; done < '$SB/rows'"
  assert_rc 0
  assert_not_contains "$OUT" "stubcid"
  assert_not_contains "$OUT" "bad line"
  assert_contains "$OUT" "ready api
ready caddy
ready migrate
wait web
wait worker"
}

t_tui_progress_fallback_when_compose_lacks_the_flag() {
  tui_fn 'dc_progress_ok json && echo json-yes || echo json-no'
  assert_contains "$OUT" "json-yes"
  stub_rc progress 1
  tui_fn 'dc_progress_ok json && echo json-yes || echo json-no; dc_progress_ok plain && echo plain-yes || echo plain-no'
  assert_contains "$OUT" "json-no"
  assert_contains "$OUT" "plain-no"
  rm -f "$STUB_DIR/rc.progress"
  EXTRA_ENV+=(STATTER_SKIP_DOCKER=1)
  tui_fn 'dc_progress_ok json && echo json-yes || echo json-no'
  assert_contains "$OUT" "json-no"
}

t_tui_compose_build_services_follow_the_file() {
  tui_fn "COMPOSE_FILE='$STATTER_HOME/docker-compose.yml'; echo \"[\$(compose_build_services)]\""
  assert_rc 0
  assert_contains "$OUT" "[api scheduler worker web status ]"
}

# tui_screen <cols> <rows> <code>: draws with the helpers at that size; output in OUT.
tui_screen() {
  tui_fn "exec 5>&1; exec 3</dev/null; tui_init; TUI_COLS=$1; TUI_ROWS=$2
if [ $1 -lt 60 ]; then TUI_NARROW=true; TUI_W=\$(($1 - 2)); else TUI_NARROW=false; TUI_W=\$(($1 - 4)); [ \$TUI_W -gt 72 ] && TUI_W=72; fi
$3"
  OUT="$(printf "%s" "$OUT" | sed $'s/\033\\[[0-9;?]*[A-Za-z]//g')"
}

max_line_width() { printf '%s\n' "$1" | sed $'s/\033\\[[0-9;?]*[A-Za-z]//g' | awk '{ if (length($0) > w) w = length($0) } END { print w + 0 }'; }

t_tui_final_screen_fits_120_80_and_55_columns() {
  local cols
  for cols in 120 80 55; do
    tui_screen "$cols" 24 "
LOCAL=false; DIR='$H_HOME/statter'; ENV_FILE='$ENV_F'; COMPOSE_FILE='$STATTER_HOME/docker-compose.yml'; CLI_HINT=statter; CLI_STAGED=true
ADMIN_EMAIL=me@example.com; GENERATED_ADMIN_PASSWORD=pw-0123456789abcdef; WAIT_FAILED=false; TUI_LOG=''
tui_final_draw"
    assert_rc 0
    assert_contains "$OUT" "Statter has been successfully installed"
    assert_contains "$OUT" "pw-0123456789abcdef" "password on the final screen at $cols"
    assert_contains "$OUT" "me@example.com"
    assert_contains "$OUT" "http://localhost:7828"
    assert_contains "$OUT" "Hit Enter or Return."
    assert_contains "$OUT" "statter upgrade"
    [ "$(max_line_width "$OUT")" -le "$cols" ] || fail "a line is wider than $cols columns: $(max_line_width "$OUT")"
    [ "$(printf '%s\n' "$OUT" | wc -l)" -le 24 ] || fail "taller than 24 rows at $cols columns: $(printf '%s\n' "$OUT" | wc -l)"
  done
}

# ---- menu descriptions wrap; pre-start findings get their own screen ----------------------------------

ADV_DESC="You choose the directory, release, reverse proxy, ports, storage, workers, and an external database or Redis."

# leading_blanks <text>: the lines in front of the first one with text.
leading_blanks() { printf '%s\n' "$1" | awk 'NF {print n + 0; exit} {n++}'; }

t_tui_menu_wraps_descriptions_inside_the_block_and_keeps_it_centered() {
  local cols rows=30 top lines body widest want
  printf '\n' >"$SB/enter"
  for cols in 55 70 120; do
    tui_screen "$cols" "$rows" "STATTER_TTY=x; exec 3<'$SB/enter'
tui_menu 'How do you want to install Statter?' -- 'Express' 'Statter installs with defaults.' 'Advanced' '$ADV_DESC'"
    assert_rc 0
    body="$(printf '%s\n' "$OUT" | sed '/^[[:space:]]*$/d')"
    widest="$(printf '%s\n' "$body" | sed 's/^ *//' | awk '{ if (length($0) > w) w = length($0) } END { print w + 0 }')"
    want=$((cols - 2)); [ "$want" -gt 72 ] && want=72
    [ "$widest" -le "$want" ] || fail "a line is $widest wide at $cols columns (limit $want)"
    [ "$(max_line_width "$OUT")" -le "$cols" ] || fail "a line is wider than the terminal at $cols columns"
    # The words are all there, in order, and the description takes more than one line.
    assert_eq "$ADV_DESC" "$(printf '%s\n' "$body" | sed -n '/Advanced/,/Use the up/p' | sed '1d;$d' | sed 's/^ *//' | tr '\n' ' ' | sed 's/ *$//')" "description at $cols"
    [ "$(printf '%s\n' "$body" | sed -n '/Advanced/,/Use the up/p' | wc -l)" -ge 4 ] || fail "the description did not wrap at $cols"
    # The description sits under the label's text, not under the marker.
    assert_contains "$OUT" "  You choose the directory"
    # Centering counts the wrapped lines: a third of the free rows on top.
    lines="$(printf '%s\n' "$OUT" | wc -l | tr -d ' ')"
    top="$(leading_blanks "$OUT")"
    assert_eq "$(((rows - (lines - top)) / 3))" "$top" "top margin at $cols columns"
  done
}

# preflight_fixture <busy ports> <project ports text>: the functions the port check calls.
preflight_fixture() {
  printf '%s' ". '$STATTER_HOME/lib/selfhosted-common.sh'
docker_enabled() { return 0; }
LIB_LOADED=true; DOMAIN=''; BEHIND_PROXY=false; HTTP_PORT=''; HTTPS_PORT=''
port_busy() { case ' $1 ' in *\" \$1 \"*) return 0 ;; esac; return 1; }
project_ports() { printf '%s\n' '$2'; }
"
}

t_a_port_held_by_another_program_is_one_warning_for_both_ports() {
  tui_fn "$(preflight_fixture '7828 7829' '')
check_ports"
  assert_rc 0
  assert_contains "$ERR" "WARNING: Ports 7828 and 7829 are in use by another program. Choose others with --http-port and --https-port, or change them later: statter configure."
  assert_eq "1" "$(printf '%s\n' "$ERR" | grep -c '^WARNING:')" "one line for two ports"
  assert_not_contains "$ERR" "statter config set"
  tui_fn "$(preflight_fixture '7829' '')
check_ports"
  assert_contains "$ERR" "WARNING: Port 7829 is in use by another program. Choose another with --https-port, or change it later: statter configure."
}

t_a_port_held_by_this_compose_project_is_not_warned_about() {
  tui_fn "$(preflight_fixture '7828 7829' '0.0.0.0:7828->80/tcp, [::]:7828->80/tcp, 0.0.0.0:7829->443/tcp')
check_ports; echo \"stop=\$PREFLIGHT_STOP\""
  assert_rc 0
  assert_not_contains "$ERR" "WARNING"
  assert_contains "$OUT" "stop=false"
  # One of the two is ours, the other is somebody else's.
  tui_fn "$(preflight_fixture '7828 7829' '0.0.0.0:7828->80/tcp')
check_ports"
  assert_contains "$ERR" "WARNING: Port 7829 is in use by another program."
  assert_not_contains "$ERR" "7828"
}

t_compose_project_asks_docker_for_the_containers_of_its_own_project() {
  : >"$STUB_DIR/log"
  tui_fn "COMPOSE_FILE='$STATTER_HOME/docker-compose.yml'; project_ports; port_is_ours 7828 && echo ours || echo not-ours"
  assert_log "ps --filter label=com.docker.compose.project=statter-selfhosted --format"
  assert_contains "$OUT" "not-ours"
}

t_screens_hold_pre_start_findings_for_a_before_we_start_screen() {
  printf '\n' >"$SB/enter"
  # With the screens up the finding is a NOTICE in the log, held for the screen, never a WARNING.
  tui_screen 70 30 "$(preflight_fixture '7828' '')
TUI_CAPTURE=true; STATTER_TTY=x; exec 3<'$SB/enter'
check_ports; check_memory_note() { :; }
echo \"held=[\$PREFLIGHT] stop=\$PREFLIGHT_STOP\" >&2
preflight_review"
  assert_rc 1
  assert_contains "$OUT" "NOTICE: Port 7828 is in use by another program."
  assert_not_contains "$OUT$ERR" "WARNING"
  assert_contains "$OUT" "Before we start"
  assert_contains "$OUT" "! Port 7828 is in use by another program."
  assert_contains "$OUT" "Continue anyway"
  # Enter takes the default, and for a busy port that is Stop: `up` would fail on it.
  assert_contains "$(printf '%s\n' "$OUT" | grep -E '^ *(●|\(\*\)) ')" "Stop"
  assert_contains "$ERR" "ERROR: stopped: nothing was installed. Port 7828 is in use"
  # Up, then Enter: Continue anyway.
  printf 'k\n' >"$SB/up-enter"
  tui_screen 70 30 "$(preflight_fixture '7828' '')
TUI_CAPTURE=true; STATTER_TTY=x; exec 3<'$SB/up-enter'
check_ports
preflight_review; echo continued >&2"
  assert_rc 0
  assert_contains "$ERR" "continued"
}

t_a_pre_start_finding_without_a_busy_port_continues_by_default() {
  printf '\n' >"$SB/enter"
  tui_screen 70 30 "TUI_CAPTURE=true; STATTER_TTY=x; exec 3<'$SB/enter'
preflight_warn 'Only 900 MB of RAM; Statter needs about 2 GB.'
preflight_review; echo continued >&2"
  assert_rc 0
  assert_contains "$OUT" "! Only 900 MB of RAM"
  assert_contains "$ERR" "continued"
  # Without the screens it is the plain warning, and no screen.
  tui_fn "preflight_warn 'Only 900 MB of RAM.'; preflight_review"
  assert_contains "$ERR" "WARNING: Only 900 MB of RAM."
  has_esc "$OUT$ERR" && fail "escape codes in the plain run"
  return 0
}

t_screens_a_busy_port_stops_by_default_before_anything_is_written() {
  stub_build_run
  printf '9611\n9612\n' >"$STUB_DIR/busy-ports"
  # Welcome, domain, Express, then Enter on "Before we start": the default is Stop.
  with_tty "" "" "" ""
  EXTRA_ENV+=(TERM=xterm STATTER_WAIT_TIMEOUT=20)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/b1" --http-port 9611 --no-bootstrap-admin
  assert_rc 1
  assert_contains "$ERR" "Before we start"
  assert_contains "$ERR" "Ports 9611 and 9612 are in use by another program."
  assert_file_missing "$SB/b1/.env" "nothing is written after Stop"
  assert_no_log "up -d"
}

t_screens_continue_anyway_installs_and_the_final_screen_has_no_port_warning() {
  stub_build_run
  printf '9621\n9622\n' >"$STUB_DIR/busy-ports"
  with_tty "" "" "" "k"
  EXTRA_ENV+=(TERM=xterm STATTER_WAIT_TIMEOUT=20)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/b2" --http-port 9621 --no-bootstrap-admin
  assert_rc 0
  assert_contains "$ERR" "Before we start"
  # Everything after the "Before we start" screen: the install screens and the final one.
  assert_not_contains "$(printf '%s' "$ERR" | sed -n '/Services started/,$p')" "in use by another program"
  assert_not_contains "$OUT" "in use by another program"
  assert_contains "$ERR" "Statter has been successfully installed"
}

t_screens_a_port_held_by_this_project_is_silent() {
  stub_build_run
  printf '9631\n9632\n' >"$STUB_DIR/busy-ports"
  printf '%s\n' '0.0.0.0:9631->80/tcp, [::]:9631->80/tcp, 0.0.0.0:9632->443/tcp' >"$STUB_DIR/out.docker-ps"
  with_tty "" "" ""
  EXTRA_ENV+=(TERM=xterm STATTER_WAIT_TIMEOUT=20)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/b3" --http-port 9631 --no-bootstrap-admin
  assert_rc 0
  assert_not_contains "$ERR" "Before we start"
  assert_not_contains "$ERR" "in use by another program"
  assert_contains "$ERR" "Statter has been successfully installed"
}

t_the_final_screen_wraps_post_install_warnings_and_drops_pre_start_notices() {
  local cols log="$SB/final.log" long
  long="the database connection to db.example.com is not encrypted. Managed databases want a long explanation about sslmode that must be wrapped, never cut"
  printf 'NOTICE: Port 7828 is in use by another program.\nWARNING: %s\n' "$long" >"$log"
  for cols in 120 70 55; do
    tui_screen "$cols" 40 "
LOCAL=false; DIR='$H_HOME/statter'; ENV_FILE='$ENV_F'; COMPOSE_FILE='$STATTER_HOME/docker-compose.yml'; CLI_HINT=statter; CLI_STAGED=true
ADMIN_EMAIL=me@example.com; GENERATED_ADMIN_PASSWORD=pw-0123456789abcdef; WAIT_FAILED=false; TUI_LOG='$log'
tui_final_draw"
    assert_rc 0
    assert_contains "$OUT" "Statter has been successfully installed"
    assert_not_contains "$OUT" "7828 is in use"
    assert_contains "$(printf '%s\n' "$OUT" | sed 's/^ *//' | grep -v '^$' | tr '\n' ' ' | tr -s ' ')" "wrapped, never cut" "the whole warning at $cols"
    [ "$(max_line_width "$OUT")" -le "$cols" ] || fail "a line is wider than $cols columns"
  done
}

t_tui_pull_rows_have_bars_only_when_wide_enough() {
  tui_screen 120 40 "TUI_FULL='#'; TUI_SHADE='-'; tui_block_reset; tui_rows_pull 'api|pulling|45|37500000|89700000
database|done|100|0|0'; printf '%s\n' \"\${TUI_BLOCK[@]}\""
  assert_contains "$OUT" "     api #"
  assert_contains "$OUT" "  45% (37.5/89.7) MB"
  [ "$(max_line_width "$OUT")" -le 72 ] || fail "rows wider than the block"
  tui_screen 55 30 "TUI_FULL='#'; TUI_SHADE='-'; tui_block_reset; tui_rows_pull 'api|pulling|45|37500000|89700000'; printf '%s\n' \"\${TUI_BLOCK[@]}\""
  assert_eq "api  45% (37.5/89.7) MB" "$OUT" "no bar under 60 columns"
}

# ---- install screen: whole runs on the stub docker ----------------------------------------------

stub_build_run() {
  cp "$FIX/compose-build.plain" "$STUB_DIR/progress.build-plain"
  printf '%s\n' 'database|running|starting|0' 'api|created||0' >"$STUB_DIR/out.ps-format.1"
  printf '%s\n' 'database|running|healthy|0' 'api|running|healthy|0' 'caddy|running||0' >"$STUB_DIR/out.ps-format.2"
}

t_screens_install_on_docker_shows_progress_and_prints_the_password_after() {
  local pw
  stub_build_run
  with_tty "" "" "me@example.com" ""
  EXTRA_ENV+=(TERM=xterm STATTER_WAIT_TIMEOUT=20)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/d1" --http-port 9411
  assert_rc 0
  pw="$(statter_env_get_of "$SB/d1/.env" BOOTSTRAP_ADMIN_PASSWORD)"
  [ -n "$pw" ] || fail "no generated password"
  # The screens: progress and the final screen, no docker output.
  assert_contains "$ERR" "Installing Statter"
  assert_contains "$ERR" "Images built"
  assert_contains "$ERR" "Services started"
  assert_contains "$ERR" "Services are healthy"
  assert_contains "$ERR" "Hit Enter or Return."
  assert_not_contains "$ERR" "exporting to image"
  assert_not_contains "$ERR" "load build definition"
  # After the screens: the plain summary in the scrollback, password included, no escape codes.
  assert_contains "$OUT" "Statter has been successfully installed."
  assert_contains "$OUT" "http://localhost:9411"
  assert_contains "$OUT" "me@example.com"
  assert_contains "$OUT" "$pw"
  assert_contains "$OUT" "Shown once"
  has_esc "$OUT" && fail "escape codes in the plain summary"
  assert_log "--progress plain build$"
  assert_log "up -d --no-build"
  assert_log "ps -a --format"
  ! log_has "$pw" || fail "the password reached a docker command line"
  assert_eq "" "$(find "$H_TMP" -name 'statter-install.*' | head -n 1)" "the install log is removed after a success"
}

t_screens_failed_step_shows_the_log_tail_and_keeps_the_log() {
  local log pw
  stub_build_run
  stub_rc up 1
  with_tty "" "" "me@example.com" ""
  EXTRA_ENV+=(TERM=xterm)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/d2" --http-port 9412
  assert_rc 1
  assert_contains "$ERR" "Starting services failed"
  assert_not_contains "$ERR" "Building images failed" "a failed start is not a failed build"
  assert_contains "$ERR" "Images built"
  assert_contains "$ERR" "docker compose up failed"
  assert_contains "$ERR" "Last lines of the log:"
  assert_contains "$ERR" "Full log:"
  log="$(find "$H_TMP" -name install.log | head -n 1)"
  [ -n "$log" ] || fail "the log was not kept"
  assert_file_mode 600 "$log"
  assert_file_mode 700 "$(dirname "$log")"
  assert_contains "$(cat "$log")" "exporting to image" "the docker output is in the log"
  pw="$(statter_env_get_of "$SB/d2/.env" BOOTSTRAP_ADMIN_PASSWORD)"
  [ -n "$pw" ] || fail "no generated password"
  ! grep -qF "$pw" "$log" || fail "the password is in the install log"
  assert_eq "install.log" "$(ls "$(dirname "$log")")" "only the log is kept"
}

t_screens_old_compose_gets_a_spinner_and_installs_the_same() {
  stub_build_run
  stub_rc progress 1
  with_tty "" "" "" ""
  EXTRA_ENV+=(TERM=xterm STATTER_WAIT_TIMEOUT=20)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/d3" --http-port 9413
  assert_rc 0
  assert_contains "$ERR" "Working; the details go to the install log."
  assert_log "compose --project-directory .* build$"
  assert_log "compose --project-directory .* up -d --no-build"
  assert_no_log "--progress plain build"
  assert_contains "$OUT" "Statter has been successfully installed."
}

t_a_fresh_env_has_no_mail_oauth_or_registration_variables() {
  local k
  run "$BASH" "$STATTER_HOME/selfhosted-init.sh" --output "$SB/o.env" --domain example.com --admin-email me@example.com
  assert_rc 0
  for k in MAIL_DRIVER MAIL_FROM_EMAIL RESEND_API_KEY SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASSWORD GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET GITHUB_CLIENT_ID GITHUB_CLIENT_SECRET REGISTRATION_OPEN; do
    assert_eq "" "$(grep "^$k=" "$SB/o.env" || true)" "$k in a new .env"
  done
  assert_not_contains "$OUT$ERR" "MAIL_DRIVER"
  assert_contains "$ERR" "Settings → Instance"
}

t_an_existing_env_with_80_and_443_is_not_touched() {
  make_lib
  . "$STATTER_HOME/lib/selfhosted-common.sh"
  statter_env_set "$ENV_F" HTTP_PORT 80
  statter_env_set "$ENV_F" HTTPS_PORT 443
  statter_env_set "$ENV_F" PUBLIC_PORT ""
  cp "$ENV_F" "$SB/env.before"
  cat >"$SB/setup.sh" <<SCRIPT
. "$SB/install-lib.sh"
set +e +u
trap - EXIT
. "$STATTER_HOME/lib/selfhosted-common.sh"
LOCAL=true; DRY_RUN=false; FORCE=false; DOMAIN=""; HTTP_PORT=9100
ENV_FILE="$ENV_F"; TEMPLATE="$STATTER_HOME/.env.selfhosted.example"
setup_env
SCRIPT
  run "$BASH" "$SB/setup.sh"
  assert_rc 0
  assert_contains "$OUT" "Keeping the existing"
  cmp -s "$SB/env.before" "$ENV_F" || fail ".env changed: $(diff "$SB/env.before" "$ENV_F" | head -c 400)"
}

# ---- spinner -----------------------------------------------------------------------------------

# spinner_frames <text>: the spinner character in front of every drawn "<label>" step line, one
# per line (escape codes removed; ASCII frames, as LANG=C gives).
spinner_frames() { # <text> <label>
  printf '%s' "$1" | sed $'s/\033\\[[0-9;?]*[A-Za-z]//g' | grep -ao "[|/\\-] $2" | cut -c1
}
frame_changes() { awk 'NR > 1 && $0 != prev { n++ } { prev = $0 } END { print n + 0 }'; }

# The regression: the frame was advanced inside "$(tui_frame)", a subshell, so it never changed;
# and the loop redrew only about 4 times a second. A silent command must still get >= 8 frames/s.
t_spinner_turns_while_the_command_prints_nothing() {
  local kind frames changes draws
  for kind in build up plain; do
    tui_fn "exec 5>'$SB/screen' 3</dev/null; tui_init; WORK_DIR='$SB'; ENV_FILE='$ENV_F'; COMPOSE_FILE='$STATTER_HOME/docker-compose.yml'; PROJECT_DIR='$STATTER_HOME'
TUI_BUILD_SERVICES='api web'
tui_job 'Silent step' 'Done' $kind sleep 3; echo rc=\$?"
    assert_contains "$OUT" "rc=0"
    frames="$(spinner_frames "$(cat "$SB/screen")" "Silent step")"
    draws="$(printf '%s\n' "$frames" | grep -c .)"
    changes="$(printf '%s\n' "$frames" | frame_changes)"
    [ "$changes" -ge 24 ] || fail "$kind: the spinner changed $changes times in 3 s of silence ($draws draws); want >= 24"
    [ "$changes" -eq $((draws - 1)) ] || fail "$kind: $draws draws but only $changes frame changes"
  done
}

t_spinner_turns_while_waiting_for_health() {
  local frames changes
  printf '%s\n' 'api|running|starting|0' >"$STUB_DIR/out.ps-format.1"
  tui_fn "exec 5>'$SB/screen' 3</dev/null; tui_init; WORK_DIR='$SB'; ENV_FILE='$ENV_F'; COMPOSE_FILE='$STATTER_HOME/docker-compose.yml'; PROJECT_DIR='$STATTER_HOME'
WAIT_TIMEOUT=3; tui_wait_ready; echo rc=\$?"
  assert_contains "$OUT" "rc=1"
  frames="$(spinner_frames "$(cat "$SB/screen")" "Waiting for services")"
  changes="$(printf '%s\n' "$frames" | frame_changes)"
  # SECONDS counts whole seconds, so a 3 s timeout lasts between 2 and 3 s.
  [ "$changes" -ge 16 ] || fail "the spinner changed $changes times in 2-3 s of waiting; want >= 16"
}

# A whole install on the stub: one line of build output, then 3 s without any.
t_spinner_turns_in_a_whole_install_during_a_silent_build() {
  local frames changes
  stub_build_run
  head -n 1 "$FIX/compose-build.plain" >"$STUB_DIR/progress.build-plain"
  with_tty "" "" "" ""
  EXTRA_ENV+=(TERM=xterm STUB_DELAY=3 STATTER_WAIT_TIMEOUT=20)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/sp" --http-port 9431
  assert_rc 0
  frames="$(spinner_frames "$ERR" "Building images")"
  changes="$(printf '%s\n' "$frames" | frame_changes)"
  [ "$changes" -ge 20 ] || fail "the build spinner changed $changes times in ~3 s of silence; want >= 20"
}

# ---- data of an earlier installation -----------------------------------------------------------

OLD_VOL=statter-selfhosted_postgres_data

t_old_volume_with_yes_stops_and_deletes_nothing() {
  echo "$OLD_VOL" >"$STUB_DIR/volumes"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/v1" --http-port 9440
  assert_rc 1
  assert_contains "$ERR" "Found data of a previous installation (Docker volume $OLD_VOL)"
  assert_contains "$ERR" "Nothing was deleted"
  assert_contains "$ERR" "--reset-data --yes"
  assert_file_missing "$SB/v1/.env" "no .env is written when the start would fail"
  assert_eq "$OLD_VOL" "$(cat "$STUB_DIR/volumes")"
  assert_no_log "volume rm"
  assert_no_log " up "
}

t_old_volume_with_reset_data_and_yes_is_deleted() {
  echo "$OLD_VOL" >"$STUB_DIR/volumes"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --reset-data --dir "$SB/v2" --http-port 9441
  assert_rc 0
  assert_contains "$ERR" "THE DATA IN IT IS LOST"
  assert_log "ps -aq --filter volume=$OLD_VOL"
  assert_log "rm -f stubcid"
  assert_log "volume rm $OLD_VOL"
  assert_file_exists "$SB/v2/.env"
  assert_eq "" "$(cat "$STUB_DIR/volumes")"
}

t_reset_data_alone_without_a_terminal_deletes_nothing() {
  echo "$OLD_VOL" >"$STUB_DIR/volumes"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --reset-data --dir "$SB/v3" --domain example.com --admin-email me@example.com
  assert_rc 1
  assert_no_log "volume rm"
}

t_old_volume_does_not_matter_for_a_kept_env() {
  echo "$OLD_VOL" >"$STUB_DIR/volumes"
  mkdir -p "$SB/v4"
  cp "$ENV_F" "$SB/v4/.env"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/v4"
  assert_rc 0
  assert_not_contains "$ERR" "Found data of a previous installation"
  assert_no_log "volume ls"
  # --force over an .env with POSTGRES_PASSWORD keeps the password: the database still fits.
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --force --dir "$SB/v4"
  assert_rc 0
  assert_not_contains "$ERR" "Found data of a previous installation"
}

t_old_volume_name_follows_the_compose_project() {
  echo "$OLD_VOL" >"$STUB_DIR/volumes"
  EXTRA_ENV+=(COMPOSE_PROJECT_NAME=Other)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/v5" --http-port 9442
  assert_rc 0 "another project does not own that volume"
  echo "other_postgres_data" >"$STUB_DIR/volumes"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/v6" --http-port 9443
  assert_rc 1
  assert_contains "$ERR" "Docker volume other_postgres_data"
}

t_old_volume_dry_run_only_describes() {
  echo "$OLD_VOL" >"$STUB_DIR/volumes"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dry-run --reset-data --dir "$SB/v7" --http-port 9444
  assert_rc 0
  assert_contains "$OUT" "[dry-run] Found data of a previous installation"
  assert_contains "$OUT" "ALL ITS DATA WOULD BE LOST"
  assert_no_log "volume rm"
  assert_file_missing "$SB/v7"
}

make_old_backup() { # <dir>: a backup of the earlier .env, as --force leaves it
  mkdir -p "$1"
  cp "$ENV_F" "$1/.env.bak.20250101000000"
}

t_old_volume_screens_enter_restores_the_previous_env() {
  echo "$OLD_VOL" >"$STUB_DIR/volumes"
  make_old_backup "$SB/v8"
  stub_build_run
  # Welcome, domain, email, Express, then Enter on the volume screen (the first choice: restore).
  with_tty "" "" "" "" ""
  EXTRA_ENV+=(TERM=xterm STATTER_WAIT_TIMEOUT=20)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/v8" --http-port 9445
  assert_rc 0
  assert_contains "$ERR" "Found data of a previous installation"
  assert_contains "$ERR" "Restore the previous .env"
  # The description wraps at word boundaries, so the phrase may break across two lines.
  assert_contains "$(printf "%s" "$ERR" | sed $'s/\033\\[[0-9;?]*[A-Za-z]//g' | tr -s " \n" "  ")" "DATA WILL BE LOST"
  cmp -s "$ENV_F" "$SB/v8/.env" || fail "the previous .env was not restored"
  assert_file_exists "$SB/v8/.env.bak.20250101000000" "the backup stays"
  assert_no_log "volume rm"
  assert_eq "$OLD_VOL" "$(cat "$STUB_DIR/volumes")"
}

t_old_volume_screens_start_from_scratch_needs_a_yes() {
  echo "$OLD_VOL" >"$STUB_DIR/volumes"
  make_old_backup "$SB/v9"
  stub_build_run
  # Volume screen: down twice to "Start from scratch"; the confirmation defaults to No: Enter stops.
  with_tty "" "" "" "" "jj" ""
  EXTRA_ENV+=(TERM=xterm)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/v9" --http-port 9446
  assert_rc 1
  assert_contains "$ERR" "Delete the Docker volume $OLD_VOL?"
  assert_contains "$ERR" "check history, users, settings"
  assert_no_log "volume rm"
  # The same, then up to "Yes".
  : >"$STUB_DIR/log"
  with_tty "" "" "" "" "jj" "k"
  EXTRA_ENV+=(STATTER_WAIT_TIMEOUT=20)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/v10" --http-port 9447
  assert_rc 0
  assert_log "volume rm $OLD_VOL"
}

t_old_volume_text_questions() {
  echo "$OLD_VOL" >"$STUB_DIR/volumes"
  make_old_backup "$SB/v11"
  EXTRA_ENV+=(TERM=dumb)
  with_tty "" "" ""
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/v11" --http-port 9448
  assert_rc 0
  assert_contains "$ERR" "1) Restore the previous .env"
  cmp -s "$ENV_F" "$SB/v11/.env" || fail "Enter did not restore the previous .env"
  with_tty "" "" "3" "y"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/v12" --http-port 9449
  assert_rc 0
  assert_log "volume rm $OLD_VOL"
}

# ---- a container that does not start ------------------------------------------------------------

stub_unhealthy_api() {
  stub_build_run
  stub_rc up 1
  stub_err up "dependency failed to start: container statter-selfhosted-api-1 is unhealthy"
  printf '%s\n' 'database|running|healthy|0' 'redis|running|healthy|0' 'api|running|unhealthy|0' >"$STUB_DIR/out.ps-format.1"
  rm -f "$STUB_DIR/out.ps-format.2"
  printf '%s\n' 'api-1  | [Nest] 1  - LOG [InstanceLoader] TypeOrmModule dependencies initialized' \
    'api-1  | error: password authentication failed for user "statter"' >"$STUB_DIR/out.logs"
}

t_unhealthy_container_shows_its_own_log_on_the_screen() {
  stub_unhealthy_api
  with_tty "" "" "" ""
  EXTRA_ENV+=(TERM=xterm)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/u1" --http-port 9450
  assert_rc 1
  assert_contains "$ERR" "Starting services failed"
  assert_contains "$ERR" "Last lines of: docker compose logs api"
  assert_contains "$ERR" 'password authentication failed for user "statter"'
  assert_contains "$ERR" "the api service did not start; its last log lines say why"
  assert_log "logs --no-color --tail=15 api"
}

t_unhealthy_container_shows_its_own_log_in_plain_text() {
  stub_unhealthy_api
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/u2" --http-port 9451
  assert_rc 1
  assert_contains "$ERR" 'password authentication failed for user "statter"'
  assert_contains "$ERR" "ERROR: the api service did not start; its last log lines say why. More: docker compose -p statter-selfhosted logs api"
}

t_service_log_lines_have_the_secrets_masked() {
  local pw
  pw="$(env_value POSTGRES_PASSWORD)"
  tui_fn "ENV_FILE='$ENV_F'; printf '%s\n' 'connect with $pw failed' 'plain line' | redact_secrets"
  assert_rc 0
  assert_contains "$OUT" "connect with *** failed"
  assert_contains "$OUT" "plain line"
  assert_not_contains "$OUT" "$pw"
}

# ---- building separately -----------------------------------------------------------------------

all_images() { printf 'statter-%s:local\n' api scheduler worker web status >"$STUB_DIR/images"; }

t_build_only_builds_and_starts_nothing() {
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --build-only --yes --dir "$SB/b1"
  assert_rc 0
  assert_log "compose .* build$"
  assert_no_log " up "
  assert_no_log " pull"
  assert_file_missing "$SB/b1" "no directory and no .env"
  assert_contains "$OUT" "Images built: statter-api:local statter-scheduler:local statter-worker:local statter-web:local statter-status:local"
  assert_eq 5 "$(grep -c . "$STUB_DIR/images")"
  assert_eq "" "$(find "$H_TMP" -name 'build.env' | head -n 1)" "the placeholder env is removed"
}

t_build_only_leaves_an_existing_env_alone() {
  mkdir -p "$SB/b2"
  cp "$ENV_F" "$SB/b2/.env"
  cp "$ENV_F" "$SB/env.before"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --build-only --yes --dir "$SB/b2"
  assert_rc 0
  assert_log "--env-file $SB/b2/.env .* build$"
  cmp -s "$SB/env.before" "$SB/b2/.env" || fail ".env changed"
}

t_build_only_on_the_screens_shows_the_services() {
  cp "$FIX/compose-build.plain" "$STUB_DIR/progress.build-plain"
  with_tty ""
  EXTRA_ENV+=(TERM=xterm)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --build-only --dir "$SB/b3"
  assert_rc 0
  assert_contains "$ERR" "Building Statter images"
  assert_contains "$ERR" "Images built"
  assert_log "--progress plain build$"
  assert_file_missing "$SB/b3"
  assert_contains "$OUT" "Images built: statter-api:local"
}

t_build_only_and_rebuild_need_local() {
  run "$BASH" "$SCRIPTS_DIR/install.sh" --build-only --yes --dry-run
  assert_rc 2
  assert_contains "$ERR" "need --local"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --rebuild --yes --dry-run
  assert_rc 2
}

t_build_only_dry_run_changes_nothing() {
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --build-only --yes --dry-run --dir "$SB/b4"
  assert_rc 0
  assert_contains "$OUT" "[dry-run] docker compose build"
  assert_no_log "build"
  assert_file_missing "$SB/b4"
}

t_local_install_uses_prebuilt_images() {
  all_images
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b5" --http-port 9460
  assert_rc 0
  assert_contains "$OUT" "Using prebuilt images (statter-api...:local for api,scheduler,worker,web,status, built 2 hours ago). Use --rebuild to build again."
  assert_no_log " build$"
  assert_log "up -d --no-build"
}

t_local_install_on_the_screens_says_prebuilt() {
  all_images
  stub_build_run
  with_tty "" "" "" ""
  EXTRA_ENV+=(TERM=xterm STATTER_WAIT_TIMEOUT=20)
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --dir "$SB/b6" --http-port 9461
  assert_rc 0
  assert_contains "$ERR" "Using prebuilt images, built 2 hours ago (--rebuild)"
  assert_not_contains "$ERR" "Building images"
  assert_no_log " build$"
}

t_rebuild_builds_although_the_images_exist() {
  all_images
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --rebuild --dir "$SB/b7" --http-port 9462
  assert_rc 0
  assert_log "compose .* build$"
  assert_log "up -d --no-build"
  assert_not_contains "$OUT" "Using prebuilt images"
}

t_a_missing_image_means_a_build() {
  all_images
  grep -v web "$STUB_DIR/images" >"$STUB_DIR/i" && mv "$STUB_DIR/i" "$STUB_DIR/images"
  run "$BASH" "$SCRIPTS_DIR/install.sh" --local --yes --dir "$SB/b8" --http-port 9463
  assert_rc 0
  assert_log "compose .* build$"
}

t_release_install_never_builds() {
  run "$BASH" "$SCRIPTS_DIR/install.sh" --yes --dry-run --dir "$SB/b9" --version 0.0.0
  assert_rc 0
  assert_contains "$OUT" "pull; docker compose up -d --no-build"
  assert_not_contains "$OUT" "docker compose build"
}

run_tests
