#!/usr/bin/env bash
# shellcheck disable=SC2034 # the modules share their globals (install-core.sh): shellcheck sees one file
# Source it, do not run it: install.sh loads it (see STATTER_INSTALL_LIBS in selfhosted-common.sh).
# status: plain text, and a screen when stdout is the terminal.

# One line for `status`: who terminates TLS, where Caddy listens and whom it trusts (no secrets).
proxy_status() {
  local bind port trusted hops
  bind="$(env_get BIND_ADDRESS)"; port="$(env_get HTTP_PORT)"; trusted="$(env_get TRUSTED_PROXIES)"; hops="$(env_get TRUST_PROXY_HOPS)"
  if [ "$(env_get PROXY_MODE)" = behind ]; then
    printf 'behind your reverse proxy (TLS ends there); Caddy on %s:%s (plain HTTP); trusted: %s; TRUST_PROXY_HOPS=%s' \
      "${bind:-*}" "${port:-80}" "${trusted:-none (X-Forwarded-* ignored)}" "${hops:-1}"
  else
    printf 'direct (Caddy faces the internet%s)%s' "${bind:+, published on $bind}" "${trusted:+; trusted: $trusted; TRUST_PROXY_HOPS=${hops:-1}}"
  fi
}

# ---- status on a terminal -----------------------------------------------------------------------
# Only when stdout is the terminal too: `statter status | grep ...` and `> file` get the text.
status_tui_ok() {
  tui_terminal_ok || return 1
  [ -n "${STATTER_TTY:-}" ] || [ -t 1 ]
}

# service|state|health|exit code|status text ("Up 2 hours (healthy)"), from compose ps.
status_rows() {
  dc ps -a --format '{{.Service}}|{{.State}}|{{.Health}}|{{.ExitCode}}|{{.Status}}' 2>/dev/null \
    | awk -F'|' 'NF >= 5 && $1 ~ /^[A-Za-z0-9_.-]+$/ && $2 ~ /^[a-z]+$/' || true
}

# The proxy in a few words (status_text has the long form).
status_proxy_short() {
  local bind port
  bind="$(env_get BIND_ADDRESS)"; port="$(env_get HTTP_PORT)"
  if [ "$(env_get PROXY_MODE)" = behind ]; then printf 'behind your reverse proxy; Caddy on %s:%s' "${bind:-*}" "${port:-80}"
  else printf 'direct: Caddy faces the internet%s' "${bind:+ on $bind}"; fi
}

status_build() {
  local rows="$1" nw name state health code text up uw mark all=true last head
  TUI_FW="$TUI_W"
  if [ "$TUI_FW" -gt 66 ]; then TUI_FW=66; fi
  if [ -n "$rows" ]; then
    while IFS='|' read -r name state health code text; do
      tui_ps_ready "$state" "$health" "$code" || all=false
    done <<EOF
$rows
EOF
  fi
  if [ -z "$rows" ]; then tui_add "${C_BOLD}${C_YELLOW}" "Statter is not running"
  elif [ "$all" = true ]; then tui_add "${C_BOLD}${C_GREEN}" "Statter is running"
  else tui_add "${C_BOLD}${C_YELLOW}" "Statter is running, but not every service is healthy"; fi
  tui_blank
  if [ "$LOCAL" = true ]; then tui_row "Version" "local build"; else tui_row "Version" "$(env_get STATTER_VERSION)"; fi
  tui_row "Address" "$(app_url)" "$C_BLUE"
  tui_row "Location" "$(tui_tilde "$DIR")"
  tui_row "Proxy" "$(status_proxy_short)"
  tui_row "Database" "$(service_mode "$(env_get DATABASE_URL)" "postgres postgresql")"
  tui_row "Redis" "$(service_mode "$(env_get REDIS_URL)" "redis rediss")"
  tui_blank
  if [ -z "$rows" ]; then
    tui_note "$C_DIM" "No containers. Start them: $(tui_dc_short) up -d"
  else
    nw="$(printf '%s\n' "$rows" | tui_name_width)"
    if [ "$nw" -lt 7 ]; then nw=7; fi
    head="$(printf '  %-*s %-10s %-9s %s' "$nw" SERVICE STATE HEALTH UPTIME)"
    tui_put "$TUI_FW" 0 "${C_DIM}$(tui_fit "$TUI_FW" "$head")"
    while IFS='|' read -r name state health code text; do
      [ -n "$name" ] || continue
      if tui_ps_ready "$state" "$health" "$code"; then mark="${C_GREEN}${TUI_OK}${C_OFF}"; else mark="${C_RED}!${C_OFF}"; fi
      up="$(printf '%s' "$text" | sed 's/ *([a-z: ]*)$//')"
      uw=$((TUI_FW - nw - 24))
      if [ "$uw" -lt 6 ]; then up=""; else up="$(tui_fit "$uw" "$up")"; fi
      tui_put "$TUI_FW" 0 "$mark $(printf '%-*s %-10s %-9s ' "$nw" "$(tui_fit "$nw" "$name")" "$(tui_fit 10 "$state")" "${health:--}")${C_DIM}${up}"
    done <<EOF
$rows
EOF
  fi
  tui_blank
  if [ -n "$(env_get DATABASE_URL)" ]; then
    tui_note "$C_YELLOW" "External database: upgrade does not dump it; run statter backup first (or use provider snapshots)."
  else
    last="$(ls -1t "$DIR"/backup-*.dump 2>/dev/null | head -n 1 || true)"
    if [ -n "$last" ]; then tui_note "$C_DIM" "Last database backup: $(basename "$last")"
    else tui_note "$C_YELLOW" "No database backup here yet: upgrade makes one, or pg_dump it yourself."; fi
  fi
  tui_note "$C_DIM" "Keep .env with the backups: its MONITOR_SECRETS_KEY opens the encrypted values."
  tui_blank
  tui_add "$C_DIM" "Enter: exit $TUI_DOT r: refresh"
  if [ "$TUI_ROWS" -ge $((TUI_N + 11 + 2)) ]; then
    last="$TUI_BUF"; head="$TUI_N"
    TUI_BUF=""; TUI_N=0
    tui_logo; tui_blank
    TUI_BUF="$TUI_BUF$last"; TUI_N=$((TUI_N + head))
  fi
}

status_screen() {
  local rows draw=true
  tui_begin
  rows="$(status_rows)"
  while :; do
    if [ "$draw" = true ]; then
      TUI_FIELD_LW=20
      if [ "$TUI_NARROW" = true ]; then TUI_FIELD_LW=0; fi
      status_build "$rows"
      tui_flush
      draw=false
    fi
    tui_readkey || break
    case "$TUI_KEY" in
      enter | q) break ;;
      r) rows="$(status_rows)"; draw=true ;;
      tick) if tui_resized; then draw=true; fi ;;
    esac
  done
  tui_leave
}

cmd_status() {
  require_installation
  tty_open || true
  if status_tui_ok; then status_screen; fi
  say "Directory:  $DIR"
  if [ "$LOCAL" = true ]; then say "Version:    local build"; else say "Version:    $(env_get STATTER_VERSION)"; fi
  say "Dashboard:  $(app_url)"
  say "Proxy:      $(proxy_status)"
  say "Database:   $(service_mode "$(env_get DATABASE_URL)" "postgres postgresql")"
  say "Redis:      $(service_mode "$(env_get REDIS_URL)" "redis rediss")"
  if [ -n "$(env_get DATABASE_URL)" ]; then say "Backups:    external database: upgrade does not dump it; run statter backup first (or use provider snapshots)"; fi
  dc ps
}
