#!/usr/bin/env bash
# shellcheck disable=SC2034 # the modules share their globals (install-core.sh): shellcheck sees one file
# Source it, do not run it: install.sh loads it (see STATTER_INSTALL_LIBS in selfhosted-common.sh).
# install: the first screens, the plain questions, the summary; and --local --build-only.

tui_welcome() {
  local draw=true
  while :; do
    if [ "$draw" = true ]; then
      tui_logo
      tui_blank
      tui_add "${C_BOLD}${C_BLUE}" "Meet Statter Self-Hosted!"
      tui_blank
      tui_add "" "You are just a few steps away from running uptime"
      tui_add "" "monitoring on your own server. If you see an error"
      tui_add "" "at any step, please open an issue at"
      tui_add "$C_BLUE" "https://github.com/${STATTER_REPO}/issues"
      tui_blank
      tui_add "$C_DIM" "Hit Enter or Return to continue."
      tui_flush
      draw=false
    fi
    tui_readkey || tui_eof
    case "$TUI_KEY" in
      enter) break ;;
      tick) if tui_resized; then draw=true; fi ;;
    esac
  done
}

tui_wanted() {
  tui_terminal_ok || return 1
  if [ -e "$ENV_FILE" ] && [ "$FORCE" != true ]; then return 1; fi
  if [ -n "$DOMAIN" ] && { [ -n "$ADMIN_EMAIL" ] || [ "$NO_BOOTSTRAP" = true ]; }; then return 1; fi
  return 0
}

tui_collect() {
  local advanced=false ask_dir=false ask_proxy=false ask_port=false ask_version=false ask_storage=false ask_workers=false ask_db=false
  tui_welcome
  if [ -z "$DOMAIN" ]; then
    tui_ask "Choose a domain/IP address you want to access Statter on." \
      "domain.tld or subdomain.domain.tld (Enter = plain http on localhost)" statter_valid_domain \
      "Use a bare hostname: no scheme, port or path."
    DOMAIN="$(printf '%s' "$REPLY_VALUE" | tr '[:upper:]' '[:lower:]')"
    if [ "$DOMAIN" = localhost ]; then DOMAIN=""; fi
  fi
  if [ -z "$ADMIN_EMAIL" ] && [ "$NO_BOOTSTRAP" != true ]; then
    tui_ask "Email of the first administrator (a password is generated and shown once)" \
      "you@example.com (Enter = skip)" statter_valid_email "That does not look like an email address."
    ADMIN_EMAIL="$REPLY_VALUE"
  fi
  if [ "$LOCAL" != true ] && ! tui_passed --dir; then ask_dir=true; fi
  if ! tui_passed --behind-proxy; then ask_proxy=true; fi
  if [ -z "$DOMAIN" ] && ! tui_passed --http-port && ! tui_passed --https-port; then ask_port=true; fi
  if [ "$LOCAL" != true ] && ! tui_passed --version; then ask_version=true; fi
  if [ -z "$S3_BUCKET" ]; then ask_storage=true; fi
  if ! tui_passed --worker-region && ! tui_passed --worker-concurrency && ! tui_passed --allow-private-targets; then ask_workers=true; fi
  if [ -z "$DATABASE_URL" ] && [ -z "$REDIS_URL" ]; then ask_db=true; fi
  if [ "$ask_dir$ask_proxy$ask_port$ask_version$ask_storage$ask_workers$ask_db" != falsefalsefalsefalsefalsefalsefalse ]; then
    tui_menu "How do you want to install Statter?" -- \
      "Express" "Statter installs with defaults." \
      "Advanced" "You choose the directory, release, reverse proxy, ports, storage, workers, and an external database or Redis."
    if [ "$TUI_CHOICE" -eq 1 ]; then advanced=true; fi
  fi
  if [ "$advanced" = true ]; then
    if [ "$ask_dir" = true ]; then
      tui_ask "Install directory" "absolute path (Enter = $DIR)" tui_valid_dir "Use an absolute path, like /opt/statter."
      if [ -n "$REPLY_VALUE" ]; then DIR="$REPLY_VALUE"; fi
    fi
    if [ "$ask_version" = true ]; then
      tui_ask "Release to install" "x.y.z or latest (Enter = latest)" tui_valid_version "Use a version like 1.2.3, or latest."
      if [ -n "$REPLY_VALUE" ]; then VERSION="${REPLY_VALUE#v}"; fi
    fi
    if [ "$ask_proxy" = true ]; then tui_group_proxy; fi
    # Behind a proxy the port was asked there (and a domain may have been set).
    if [ "$ask_port" = true ] && [ "$BEHIND_PROXY" != true ]; then tui_group_network; fi
    if [ "$ask_storage" = true ]; then tui_group_storage; fi
    if [ "$ask_workers" = true ]; then tui_group_workers; fi
    if [ "$ask_db" = true ]; then tui_group_database; fi
  fi
  TUI_DONE=true
}

tui_flow() {
  tui_wanted || return 0
  tui_begin
  tui_collect
  set_paths
  tui_capture_begin
  TUI_STEP="Checking the system"
  TUI_DIRTY=true
  tui_inst_draw "$(tui_step_line "${C_BLUE}${TUI_FRAMES[0]}${C_OFF}" "Checking the system" "")"
}

# The final screen; on a terminal too short for it, again without the rules, then with one line
# per note.
tui_final_draw() {
  TUI_COMPACT=0
  tui_final_build
  while [ "$TUI_N" -ge "$TUI_ROWS" ] && [ "$TUI_COMPACT" -lt 2 ]; do
    TUI_BUF=""
    TUI_N=0
    TUI_COMPACT=$((TUI_COMPACT + 1))
    tui_final_build
  done
  tui_flush
}

tui_final_build() {
  local url scheme dcs cli warns="" line h
  url="$(app_url)"
  scheme="$(env_get APP_SCHEME)"
  TUI_FW="$TUI_W"
  if [ "$TUI_FW" -gt 66 ]; then TUI_FW=66; fi
  TUI_FIELD_LW=20
  if [ "$TUI_NARROW" = true ]; then TUI_FIELD_LW=0; fi
  dcs="$(tui_dc_short)"
  cli="$(cli_hint)"
  if [ -n "$TUI_LOG" ]; then warns="$(grep '^WARNING: ' "$TUI_LOG" 2>/dev/null | sed 's/^WARNING: //' | head -n 3 || true)"; fi

  if [ "$WAIT_FAILED" = true ]; then
    tui_add "${C_BOLD}${C_YELLOW}" "Statter was started, but not every service is healthy yet"
  else
    tui_add "${C_BOLD}${C_GREEN}" "Statter has been successfully installed"
  fi
  tui_blank
  tui_field "Dashboard" "$url" "$C_BLUE"
  if [ -n "$GENERATED_ADMIN_PASSWORD" ]; then
    tui_field "Administrator email" "$ADMIN_EMAIL"
    tui_field "Password" "$GENERATED_ADMIN_PASSWORD" "$C_BOLD"
    tui_note "$C_YELLOW" "Shown once (printed again after Enter)."
  elif [ "$NO_BOOTSTRAP" = true ] || [ -z "$ADMIN_EMAIL" ]; then
    tui_note "$C_YELLOW" "No administrator yet: the first person to register becomes the administrator."
  fi
  tui_blank
  tui_row "Logs" "$dcs logs -f api"
  if [ -n "$cli" ]; then
    tui_row "Manage" "$(tui_tilde "$cli") help"
    tui_row "Upgrade" "$(tui_tilde "$cli") upgrade"
    tui_row "Status" "$(tui_tilde "$cli") status"
  else
    tui_row "Upgrade" "$(tui_tilde "$(self_hint)") upgrade"
    tui_row "Status" "$(tui_tilde "$(self_hint)") status"
  fi
  tui_row "Back up" "$(tui_tilde "$ENV_FILE")"
  tui_row "" "holds MONITOR_SECRETS_KEY; keep with dumps" "$C_DIM"
  tui_blank
  tui_note "$C_DIM" "Open the dashboard → Settings → Instance to set up mail, Google/GitHub sign-in and registration."
  tui_note "$C_DIM" "Until mail is set up, login codes appear in: $dcs logs api"
  tui_note "$C_DIM" "Guide: https://statter.space/docs/self-hosting/email"
  if [ "$(env_get PROXY_MODE)" = behind ]; then
    tui_note "$C_DIM" "Your proxy: forward $(env_get APP_DOMAIN) and $(env_get STATUS_DOMAIN) to port $(env_get HTTP_PORT) here, with Host, X-Forwarded-For/-Proto and WebSocket upgrades."
  elif [ "$scheme" = https ]; then
    tui_note "$C_DIM" "DNS: point $(env_get APP_DOMAIN) and $(env_get STATUS_DOMAIN) at this server (ports 80, 443 open)."
  fi
  if [ -n "$warns" ]; then
    tui_blank
    # Wrapped at word boundaries, never cut; the continuation lines hang under the text.
    while IFS= read -r line; do tui_put "$TUI_FW" 0 "${C_YELLOW}${line}"; done <<EOF
$(printf '%s\n' "$warns" | while IFS= read -r line; do tui_wrap $((TUI_FW - 2)) "$line" | sed -e '1s/^/! /' -e '2,$s/^/  /'; done)
EOF
  fi
  tui_blank
  tui_add "$C_DIM" "Hit Enter or Return."
  # The logo goes on top when the whole block still fits.
  h="$TUI_N"
  if [ "$TUI_ROWS" -ge $((h + 11 + 2)) ]; then
    line="$TUI_BUF"
    TUI_BUF=""
    TUI_N=0
    tui_logo
    tui_blank
    TUI_BUF="$TUI_BUF$line"
    TUI_N=$((TUI_N + h))
  fi
}

# The final screen until Enter, then a clean terminal; summary prints the plain text after it.
tui_summary() {
  local draw=true
  tui_stop_bg
  tui_capture_end
  while :; do
    if [ "$draw" = true ]; then tui_final_draw; draw=false; fi
    tui_readkey || break
    case "$TUI_KEY" in
      enter) break ;;
      tick) if tui_resized; then draw=true; fi ;;
    esac
  done
  printf '\033[H\033[2J' >&5
  tui_restore
  if [ -n "$TUI_LOG" ] && grep -q '^WARNING: ' "$TUI_LOG" 2>/dev/null; then
    grep '^WARNING: ' "$TUI_LOG" >&2 || true
  fi
}

gather_inputs() {
  if [ "$TTY_OK" = true ] && [ "$TUI_DONE" != true ]; then
    if [ -z "$DOMAIN" ]; then
      ask "Domain for Statter (e.g. statter.example.com; Enter = plain http on localhost, no certificates):"
      DOMAIN="$REPLY_VALUE"
    fi
    if [ -z "$ADMIN_EMAIL" ] && [ "$NO_BOOTSTRAP" != true ]; then
      ask "Email of the first administrator (a password is generated for it; Enter = skip):"
      ADMIN_EMAIL="$REPLY_VALUE"
    fi
  fi

  DOMAIN="$(printf '%s' "$DOMAIN" | tr '[:upper:]' '[:lower:]')"
  [ "$DOMAIN" = localhost ] && DOMAIN=""
  if [ "$BEHIND_PROXY" = true ] && [ -z "$DOMAIN" ]; then usage_error "--behind-proxy needs --domain <host>: the name your proxy serves"; fi
  check_port_flag

  if [ -n "$DOMAIN" ] && ! statter_valid_domain "$DOMAIN"; then usage_error "--domain must be a bare hostname (no scheme, port or path)"; fi
  if [ -n "$ADMIN_EMAIL" ] && ! statter_valid_email "$ADMIN_EMAIL"; then usage_error "'$ADMIN_EMAIL' is not a valid email address"; fi
  check_advanced_inputs
  advanced_warnings

  if [ -n "$ADMIN_EMAIL" ]; then return 0; fi
  if [ "$NO_BOOTSTRAP" = true ]; then
    preflight_note "no bootstrap administrator: the FIRST PERSON TO REGISTER becomes the administrator, without email verification"
    return 0
  fi
  if [ -n "$DOMAIN" ]; then
    if [ "$TTY_OK" = true ] && ask_yes_no "No administrator email given. On a public domain whoever registers first becomes the administrator. Continue anyway? [y/N]" n; then
      preflight_note "continuing without a bootstrap administrator: register yourself immediately after the start"
      NO_BOOTSTRAP=true
      return 0
    fi
    problem "a public domain needs --admin-email <you@example.com> (or --no-bootstrap-admin, which lets the first person to register become the administrator)"
  else
    preflight_note "no administrator email: the first person to register at the localhost address becomes the administrator (use --admin-email to avoid that)"
  fi
}

summary() {
  local url scheme
  if [ "$DRY_RUN" = true ]; then
    plan "then print the dashboard URL, DNS records, next steps and backup reminders"
    if [ -n "$ADMIN_EMAIL" ]; then plan "and show the generated administrator password once"; fi
    if [ "$PROBLEMS" -gt 0 ]; then say "Dry run found $PROBLEMS problem(s) that would stop a real run."; fi
    return 0
  fi
  # The screens end here; the plain text below stays in the scrollback, password included.
  if [ "$TUI_CAPTURE" = true ]; then tui_summary; fi
  url="$(app_url)"
  scheme="$(env_get APP_SCHEME)"
  say
  if [ "$WAIT_FAILED" = true ]; then say "Statter was started, but not every service is healthy yet."
  elif [ "$TUI_ON" = true ]; then say "Statter has been successfully installed."
  else say "Statter is running."; fi
  say "  Dashboard:  $url"
  if [ "$(env_get PROXY_MODE)" = behind ]; then
    say
    say "Your reverse proxy: point DNS for these names at it, and have it forward them to this server,"
    say "port $(env_get HTTP_PORT) (plain HTTP; Caddy issues no certificates in this mode):"
    say "  $(env_get APP_DOMAIN)"
    say "  $(env_get STATUS_DOMAIN)"
    say "Pass on the Host header, X-Forwarded-For, X-Forwarded-Proto and WebSocket upgrades (/socket.io/)."
    say "Only $(env_get TRUSTED_PROXIES) may set X-Forwarded-*. Guide: https://statter.space/docs/self-hosting/reverse-proxy"
  elif [ "$scheme" = https ]; then
    say
    say "DNS: point A (or AAAA) records for these names at this server, with ports 80 and 443 open:"
    say "  $(env_get APP_DOMAIN)"
    say "  $(env_get STATUS_DOMAIN)"
    say "Certificates are issued automatically once the names resolve."
  fi
  say
  say "Next: open $url and sign in, then Settings → Instance: mail, sign-in with Google/GitHub, registration."
  say "  Until mail is set up, login and invitation codes appear in the API log: $(dc_hint) logs api"
  say "  Guide: https://statter.space/docs/self-hosting/email"
  say
  say "Back up $ENV_FILE together with your database dumps. Losing MONITOR_SECRETS_KEY means losing the"
  say "stored license token and every encrypted value (monitor passwords, integration tokens)."
  say
  say "Logs:      $(dc_hint) logs -f api"
  if [ -n "$(cli_hint)" ]; then
    say "Manage:    $(cli_hint) help     (domain, config, license, admin)"
    say "Upgrade:   $(cli_hint) upgrade"
    say "Status:    $(cli_hint) status"
  else
    say "Upgrade:   $(self_hint) upgrade"
    say "Status:    $(self_hint) status"
  fi
  if [ -n "$GENERATED_ADMIN_PASSWORD" ]; then
    statter_print_admin_box "$ADMIN_EMAIL" "$GENERATED_ADMIN_PASSWORD"
    say "(Shown once. If this output is logged or recorded, change the password after signing in.)"
  fi
}

cmd_install() {
  check_platform
  set_paths
  tty_open || true
  tui_flow
  check_tools
  check_docker
  check_memory
  check_writable
  resolve_version

  if [ "$LOCAL" != true ]; then
    if [ "$DRY_RUN" = true ]; then
      plan "download from $STATTER_RELEASE_BASE/v${VERSION/latest/<latest>}/: $(statter_release_assets) SHA256SUMS"
      plan "verify checksums, then place docker-compose.yml, Caddyfile.selfhosted, .env.selfhosted.example, selfhosted-init.sh, install.sh, statter.sh, lib/ in $DIR"
      plan "link the 'statter' command into ${STATTER_BIN_DIR:-/usr/local/bin} when that is writable"
    else
      if [ "$TUI_CAPTURE" = true ]; then tui_fg "Downloading release" "Release downloaded and verified" stage_release; else stage_release; fi
    fi
  else
    say "Using the clone at $REPO_ROOT (images are built locally, unless statter-*:local exist already)."
  fi

  local new_env=false
  if [ ! -e "$ENV_FILE" ] || [ "$FORCE" = true ]; then
    new_env=true
    gather_inputs
    check_ports
    validate_domain
  fi
  preflight_review

  TUI_STEP="Writing the configuration"
  if [ "$DRY_RUN" != true ]; then
    mkdir -p "$DIR"
    if [ "$LOCAL" != true ]; then place_release; link_cli; fi
  fi
  if [ "$new_env" = true ]; then check_old_volume; fi
  setup_env
  start_stack
  summary
}

# --local --build-only: the images and nothing else. No .env is written; without one, compose gets
# placeholders for the variables it insists on (they end up in no image: the build args only
# have defaults then, as in the release images).
cmd_build_only() {
  local k
  check_platform
  set_paths
  tty_open || true
  check_docker
  [ -f "$COMPOSE_FILE" ] || die "no compose file at $COMPOSE_FILE"
  if [ "$DRY_RUN" = true ]; then
    plan "docker compose build ($(compose_build_services | sed 's/ *$//')) -> $(local_images)"
    plan "start nothing; ${ENV_FILE} is not created or changed"
    return 0
  fi
  if [ ! -f "$ENV_FILE" ]; then
    make_work_dir
    ENV_FILE="$WORK_DIR/build.env"
    for k in $(grep -o '\${[A-Z0-9_]*:?' "$COMPOSE_FILE" | sed 's/^\${//; s/:?$//' | sort -u); do
      printf '%s=build-only-placeholder\n' "$k"
    done >"$ENV_FILE"
  fi
  if tui_terminal_ok; then
    TUI_TITLE="Building Statter images"
    tui_begin
    tui_capture_begin
    TUI_DIRTY=true
    tui_build_images || die "building the images failed; see the log"
    tui_inst_draw ""
    tui_capture_end
    printf '\033[H\033[2J' >&5
    tui_restore
  else
    dc build || die "building the images failed (see above)"
  fi
  say "Images built: $(local_images)"
  say "Nothing was started and no .env was written. Install with them: scripts/install.sh --local"
  say "(it uses these images as they are; --rebuild builds again)"
}
