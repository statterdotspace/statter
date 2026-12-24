#!/usr/bin/env bash
# shellcheck disable=SC2034 # the modules share their globals (install-core.sh): shellcheck sees one file
# Source it, do not run it: install.sh loads it (see STATTER_INSTALL_LIBS in selfhosted-common.sh).
# The install screen: steps with a spinner, progress rows parsed from compose, the failure screen.

# tui_mb <bytes>: megabytes with one decimal, as docker counts them (10^6).
tui_mb() { awk -v b="$1" 'BEGIN { printf "%.1f", b / 1000000 }'; }

# tui_bar <percent> <width>: a filled part and a shaded rest.
tui_bar() {
  local fill=$(( $1 * $2 / 100 ))
  if [ "$fill" -gt "$2" ]; then fill="$2"; fi
  if [ "$fill" -lt 0 ]; then fill=0; fi
  printf '%s%s%s%s%s' "$C_BLUE" "$(tui_repeat "$fill" "$TUI_FULL")" "$C_DIM" "$(tui_repeat $(($2 - fill)) "$TUI_SHADE")" "$C_OFF"
}

# tui_pull_row <name> <name width> <state> <percent> <current bytes> <total bytes> <bar width>:
# the name right-aligned in its column, then the bar (none when the width is 0), percent and size.
tui_pull_row() {
  local s size=""
  s="$(printf '%*s' "$2" "$1")"
  if [ "$7" -gt 0 ]; then s="$s $(tui_bar "$4" "$7")"; fi
  if [ "$6" -gt 0 ]; then size=" ($(tui_mb "$5")/$(tui_mb "$6")) MB"; fi
  case "$3" in
    error) printf '%s %sfailed%s' "$s" "$C_RED" "$C_OFF" ;;
    *) printf '%s %3d%%%s%s%s' "$s" "$4" "$C_DIM" "$size" "$C_OFF" ;;
  esac
}

# tui_parse_pull <log of `docker compose --progress json pull`>: one line per service, in the
# order they appear: service|state|percent|current bytes|total bytes. State: pulling, done,
# skipped, error. Bytes count only layers whose size docker reported; percent falls back to the
# share of finished layers and stays below 100 until docker says the service is pulled.
tui_parse_pull() {
  awk '
    function str(k,   p) {
      if (match($0, "\"" k "\":\"[^\"]*\"")) { p = substr($0, RSTART, RLENGTH); sub("^\"" k "\":\"", "", p); sub("\"$", "", p); return p }
      return ""
    }
    function num(k,   p) {
      if (match($0, "\"" k "\":[0-9]+")) { p = substr($0, RSTART, RLENGTH); sub("^\"" k "\":", "", p); return p + 0 }
      return -1
    }
    function svc(s) { if (!(s in st)) { order[++n] = s; st[s] = "pulling" } }
    /^\{/ {
      id = str("id"); if (id == "") next
      par = str("parent_id"); text = str("text")
      if (par == "") {
        svc(id)
        if (text ~ /^Pulled/) st[id] = "done"
        else if (text ~ /^Skipped/) st[id] = "skipped"
        else if (text ~ /[Ee]rror/) st[id] = "error"
        next
      }
      svc(par); k = par SUBSEP id
      if (!(k in layer)) { layer[k] = 1; nl[par]++ }
      t = num("total"); c = num("current")
      if (text == "Downloading" && t > 0) {
        if (!(k in tot)) { tot[k] = t; stot[par] += t; cur[k] = 0 }
        if (c >= 0) { scur[par] += c - cur[k]; cur[k] = c }
      }
      if (text ~ /^(Download complete|Pull complete|Already exists)/ && (k in tot)) { scur[par] += tot[k] - cur[k]; cur[k] = tot[k] }
      if (text ~ /^(Pull complete|Already exists)/ && !(k in fin)) { fin[k] = 1; nf[par]++ }
      if (text ~ /[Ee]rror/) st[par] = "error"
    }
    END {
      for (i = 1; i <= n; i++) {
        s = order[i]
        if (st[s] == "done" || st[s] == "skipped") p = 100
        else if (stot[s] > 0) p = int(scur[s] * 100 / stot[s])
        else if (nl[s] > 0) p = int(nf[s] * 100 / nl[s])
        else p = 0
        if (p > 99 && st[s] != "done" && st[s] != "skipped") p = 99
        printf "%s|%s|%d|%d|%d\n", s, st[s], p, scur[s] + 0, stot[s] + 0
      }
    }' "$1" 2>/dev/null || true
}

# tui_parse_build <log of `docker compose --progress plain up --build`> [service ...]: one line per
# service: service|state|step. The listed services come first and stay "queued" until BuildKit
# mentions them ("#N [api 3/7] ..."); "building" until their "exporting to image" step is DONE.
tui_parse_build() {
  local log="$1"
  shift
  awk -v pre="$*" '
    function add(s) { if (!(s in st)) { order[++n] = s; st[s] = "queued" } }
    BEGIN { m = split(pre, p, " "); for (i = 1; i <= m; i++) add(p[i]) }
    /^#[0-9]+ \[/ {
      num = $1; sub(/^#/, "", num)
      s = $0; sub(/^#[0-9]+ \[/, "", s)
      e = index(s, "]"); if (e == 0) next
      inside = substr(s, 1, e - 1); rest = substr(s, e + 2)
      k = split(inside, a, " "); name = a[1]
      if (name == "" || name == "internal") next
      add(name); owner[num] = name
      if (st[name] == "queued") st[name] = "building"
      if (a[k] ~ /^[0-9]+\/[0-9]+$/) step[name] = "step " a[k]
      if (rest ~ /^exporting to image/) export[num] = name
      next
    }
    /^#[0-9]+ DONE/ { num = $1; sub(/^#/, "", num); if (num in export) st[export[num]] = "done"; next }
    /^#[0-9]+ ERROR/ { num = $1; sub(/^#/, "", num); if (num in owner) st[owner[num]] = "error"; next }
    END { for (i = 1; i <= n; i++) { s = order[i]; printf "%s|%s|%s\n", s, st[s], (st[s] == "building" ? step[s] : "") } }
  ' "$log" 2>/dev/null || true
}

# tui_parse_ps: stdin from `docker compose ps -a --format '{{.Service}}|{{.State}}|{{.Health}}|{{.ExitCode}}'`;
# keeps the lines that have that shape (anything else means the format is not supported).
tui_parse_ps() { awk -F'|' 'NF == 4 && $1 ~ /^[A-Za-z0-9_.-]+$/ && $2 ~ /^[a-z]+$/' 2>/dev/null || true; }

# tui_ps_ready <state> <health> <exit code>: the same rule as not_ready.
tui_ps_ready() {
  if [ "$1" = exited ] && [ "$3" = 0 ]; then return 0; fi
  [ "$1" = running ] || return 1
  [ -z "$2" ] || [ "$2" = healthy ]
}

# The install screen with TUI_BLOCK under the finished steps until Enter, then a clean terminal.
tui_done_wait() {
  local draw=true
  tui_stop_bg
  tui_capture_end
  while :; do
    if [ "$draw" = true ]; then TUI_DIRTY=true; tui_inst_draw ""; draw=false; fi
    tui_readkey || break
    case "$TUI_KEY" in
      enter) break ;;
      tick) if tui_resized; then draw=true; fi ;;
    esac
  done
  tui_leave
  if [ -n "$TUI_LOG" ] && grep -q '^WARNING: ' "$TUI_LOG" 2>/dev/null; then grep '^WARNING: ' "$TUI_LOG" >&2 || true; fi
}

# ---- The install screen -------------------------------------------------------------------------
# Logo (when it fits), "Installing Statter", one line per finished step, the running step with a
# spinner and its rows (a bar per image, a line per service). Redrawn in place several times a
# second while the step runs in the background; the step's output goes to its own log, which is
# appended to the install log when it ends.

# Fixes the top margin for the whole install, so the block does not move as rows appear.
tui_inst_layout() {
  local h=$((2 + 5 + 1 + 9))
  TUI_LOGO_ON=false
  if [ "$TUI_ROWS" -ge $((h + 11 + 2)) ]; then TUI_LOGO_ON=true; h=$((h + 11)); fi
  TUI_TOP="$(tui_top_n "$TUI_ROWS" "$h")"
}

tui_block_reset() { TUI_BLOCK=(); TUI_BLOCK_N=0; }
tui_block_add() { TUI_BLOCK[$TUI_BLOCK_N]="$1"; TUI_BLOCK_N=$((TUI_BLOCK_N + 1)); }
tui_block_wrap() { # <color> <text>: wrapped to the block; a leading "! " hangs
  local line ind=""
  case "$2" in "! "*) ind="  " ;; esac
  while IFS= read -r line; do tui_block_add "${1}${line}${C_OFF}"; done <<EOF
$(tui_wrap $((TUI_W - ${#ind})) "$2" | sed "2,\$s/^/$ind/")
EOF
}

# tui_step_line <mark> <label> <seconds|"">: the label and, flush right, the elapsed time.
tui_step_line() {
  local clock="" gap
  if [ -n "$3" ]; then clock="$(tui_clock "$3")"; fi
  gap=$((TUI_W - 2 - ${#2} - ${#clock}))
  if [ "$gap" -lt 1 ]; then gap=1; fi
  printf '%s %s%*s%s%s%s' "$1" "$2" "$gap" '' "$C_DIM" "$clock" "$C_OFF"
}

# tui_step_done <label> <seconds> [warn|fail]
tui_step_done() {
  local mark="${C_GREEN}${TUI_OK}${C_OFF}"
  case "${3:-}" in
    warn) mark="${C_YELLOW}!${C_OFF}" ;;
    fail) mark="${C_RED}${TUI_BAD}${C_OFF}" ;;
  esac
  TUI_DONE_TEXT="${TUI_DONE_TEXT}${mark}|${1}|${2}"$'\n'
}

# tui_inst_draw <step line|"">: the install screen with TUI_BLOCK under the step line.
tui_inst_draw() {
  local mark label secs i=0 n=0
  if tui_resized || [ "$TUI_DIRTY" = true ]; then
    tui_inst_layout
    printf '\033[2J' >&5
    TUI_DIRTY=false
  fi
  if [ "$TUI_LOGO_ON" = true ]; then tui_logo; tui_blank; n=11; fi
  tui_put "${#TUI_TITLE}" 0 "${C_BOLD}${TUI_TITLE}"
  tui_blank
  n=$((n + 2))
  # Finished steps are kept as mark|label|seconds and laid out for the current width.
  while IFS="|" read -r mark label secs; do
    if [ -n "$label" ]; then tui_put "$TUI_W" 0 "$(tui_step_line "$mark" "$label" "$secs")"; n=$((n + 1)); fi
  done <<EOF
$TUI_DONE_TEXT
EOF
  TUI_HDR_ROW=$((TUI_TOP + n + 1))
  TUI_HDR_COL=$(($(tui_pad_n "$TUI_COLS" "$TUI_W") + 1))
  if [ -n "$1" ]; then tui_put "$TUI_W" 0 "$1"; fi
  while [ "$i" -lt "$TUI_BLOCK_N" ]; do
    tui_put "$TUI_W" 0 "${TUI_BLOCK[$i]}"
    i=$((i + 1))
  done
  tui_flush redraw
}

# The spinner advances in tui_tick, in this shell. tui_frame only prints: it is called as
# "$(tui_frame)", in a subshell, where an increment would be lost (the spinner then never moved).
tui_tick() { TUI_FRAME=$((TUI_FRAME + 1)); }
tui_frame() { # the current spinner frame, colored
  printf '%s%s%s' "$C_BLUE" "${TUI_FRAMES[$((TUI_FRAME % ${#TUI_FRAMES[@]}))]}" "$C_OFF"
}

# Polls `compose ps` in the background, at most once a second, so a slow docker never holds the
# spinner up. True when a poll has just finished; its rows are then in TUI_PS_ROWS.
TUI_PS_ROWS=""
TUI_PS_NEXT=0
tui_ps_poll() {
  local f="$WORK_DIR/ps.rows"
  if [ -n "$TUI_PS_PID" ]; then
    if kill -0 "$TUI_PS_PID" 2>/dev/null; then return 1; fi
    wait "$TUI_PS_PID" 2>/dev/null || true
    TUI_PS_PID=""
    TUI_PS_ROWS="$(cat "$f" 2>/dev/null || true)"
    TUI_PS_NEXT=$((SECONDS + 1))
    return 0
  fi
  if [ "$SECONDS" -ge "$TUI_PS_NEXT" ]; then
    ( tui_ps_rows >"$f.tmp" 2>/dev/null || true; mv -f "$f.tmp" "$f" ) </dev/null &
    TUI_PS_PID=$!
  fi
  return 1
}
tui_ps_poll_reset() { tui_ps_poll_stop; TUI_PS_ROWS=""; TUI_PS_NEXT=0; rm -f "$WORK_DIR/ps.rows"; }
tui_ps_poll_stop() {
  if [ -n "$TUI_PS_PID" ]; then
    kill "$TUI_PS_PID" 2>/dev/null || true
    { wait "$TUI_PS_PID"; } 2>/dev/null || true
    TUI_PS_PID=""
  fi
}

tui_name_width() { # stdin: rows service|...; the widest name, at most 16
  awk -F'|' '{ if (length($1) > w) w = length($1) } END { if (w > 16) w = 16; print w + 0 }'
}

tui_rows_pull() { # <rows of tui_parse_pull>
  local nw bw=0 name state pct cur tot
  nw="$(printf '%s\n' "$1" | tui_name_width)"
  if [ "$TUI_NARROW" != true ]; then bw=$((TUI_W - nw - 25)); if [ "$bw" -lt 10 ]; then bw=10; fi; fi
  while IFS='|' read -r name state pct cur tot; do
    [ -n "$name" ] || continue
    tui_block_add "$(tui_pull_row "$name" "$nw" "$state" "$pct" "$cur" "$tot" "$bw")"
  done <<EOF
$1
EOF
}

tui_rows_build() { # <rows of tui_parse_build> <spinner frame>
  local nw name state step mark
  nw="$(printf '%s\n' "$1" | tui_name_width)"
  while IFS='|' read -r name state step; do
    [ -n "$name" ] || continue
    case "$state" in
      done) mark="${C_GREEN}${TUI_OK}${C_OFF}"; state="built" ;;
      error) mark="${C_RED}${TUI_BAD}${C_OFF}"; state="failed" ;;
      building) mark="$2"; state="building${step:+ $TUI_DOT $step}" ;;
      *) mark="${C_DIM}${TUI_DOT}${C_OFF}" ;;
    esac
    tui_block_add "$(printf '%s %-*s %s%s%s' "$mark" "$nw" "$name" "$C_DIM" "$state" "$C_OFF")"
  done <<EOF
$1
EOF
}

tui_rows_ps() { # <rows of tui_parse_ps> <spinner frame> [final]
  local nw name state health code mark text
  nw="$(printf '%s\n' "$1" | tui_name_width)"
  while IFS='|' read -r name state health code; do
    [ -n "$name" ] || continue
    if tui_ps_ready "$state" "$health" "$code"; then
      mark="${C_GREEN}${TUI_OK}${C_OFF}"
      if [ "$state" = exited ]; then text="done"; else text="${health:-running}"; fi
    else
      if [ "${3:-}" = final ]; then mark="${C_RED}!${C_OFF}"; else mark="$2"; fi
      text="$state${health:+ $TUI_DOT $health}"
      if [ "$state" = running ] && [ "$health" = starting ]; then text="starting"; fi
    fi
    tui_block_add "$(printf '%s %-*s %s%s%s' "$mark" "$nw" "$name" "$C_DIM" "$text" "$C_OFF")"
  done <<EOF
$1
EOF
}

tui_ps_rows() { dc ps -a --format '{{.Service}}|{{.State}}|{{.Health}}|{{.ExitCode}}' 2>/dev/null | tui_parse_ps; }

# tui_job <label> <done label> <pull|build|up|plain> <command...>: runs the command in the
# background, output in a step log, and redraws until it ends. Returns the command's status.
# Without structured progress (an old compose, or nothing parsable) the step is a spinner, a timer
# and one line of status. The redraw runs about ten times a second whether or not the command
# writes anything: nothing in the loop waits for new output (compose ps runs in the background).
tui_job() {
  local label="$1" done_label="$2" kind="$3" log rc=0 start="$SECONDS" rows=""
  shift 3
  log="$WORK_DIR/step.log"
  : >"$log"
  TUI_STEP="$label"
  tui_ps_poll_reset
  "$@" >"$log" 2>&1 </dev/null &
  TUI_STEP_PID=$!
  while kill -0 "$TUI_STEP_PID" 2>/dev/null; do
    tui_tick
    tui_block_reset
    case "$kind" in
      pull) rows="$(tui_parse_pull "$log")"; tui_rows_pull "$rows" ;;
      build)
        rows="$(tui_parse_build "$log" $TUI_BUILD_SERVICES)"
        tui_rows_build "$rows" "$(tui_frame)"
        ;;
      up)
        tui_ps_poll || true
        tui_rows_ps "$TUI_PS_ROWS" "$(tui_frame)"
        ;;
    esac
    if [ "$TUI_BLOCK_N" -eq 0 ]; then tui_block_add "  ${C_DIM}Working; the details go to the install log.${C_OFF}"; fi
    tui_inst_draw "$(tui_step_line "$(tui_frame)" "$label" $((SECONDS - start)))"
    sleep 0.05
  done
  wait "$TUI_STEP_PID" || rc=$?
  TUI_STEP_PID=""
  tui_ps_poll_stop
  cat "$log"
  STEP_LOG_TAIL="$(tail -n 40 "$log" 2>/dev/null || true)"
  rm -f "$log"
  if [ "$rc" -eq 0 ]; then tui_step_done "$done_label" $((SECONDS - start)); TUI_STEP=""; fi
  tui_block_reset
  return "$rc"
}

# tui_fg <label> <done label> <function...>: a step that has to run in this shell (it sets
# variables), with only the spinner animated, by a background loop that rewrites one cell.
tui_fg() {
  local label="$1" done_label="$2" start="$SECONDS" f
  shift 2
  TUI_STEP="$label"
  tui_block_reset
  tui_inst_draw "$(tui_step_line "${C_BLUE}${TUI_FRAMES[0]}${C_OFF}" "$label" "")"
  (
    i=0
    while :; do
      f="${TUI_FRAMES[$((i % ${#TUI_FRAMES[@]}))]}"
      printf '\033[%d;%dH%s%s%s' "$TUI_HDR_ROW" "$TUI_HDR_COL" "$C_BLUE" "$f" "$C_OFF" >&5
      i=$((i + 1))
      sleep 0.1
    done
  ) </dev/null >/dev/null 2>&1 &
  TUI_SPIN_PID=$!
  "$@"
  tui_stop_bg
  tui_step_done "$done_label" $((SECONDS - start))
  TUI_STEP=""
}

tui_stop_bg() {
  tui_ps_poll_stop
  if [ -n "$TUI_SPIN_PID" ]; then
    kill "$TUI_SPIN_PID" 2>/dev/null || true
    { wait "$TUI_SPIN_PID"; } 2>/dev/null || true
    TUI_SPIN_PID=""
  fi
  if [ -n "$TUI_STEP_PID" ]; then
    kill "$TUI_STEP_PID" 2>/dev/null || true
    { wait "$TUI_STEP_PID"; } 2>/dev/null || true
    TUI_STEP_PID=""
  fi
}

# wait_ready with a line per container, polled once a second. When `ps --format` gives nothing
# usable it falls back to not_ready and a single status line. Same rule, same timeout, same
# warnings (into the log).
tui_wait_ready() {
  local start="$SECONDS" rows="" pending="" elapsed label="Waiting for services to become healthy"
  if ! docker_enabled; then say "[skip-docker] waiting for the stack skipped"; return 0; fi
  say "Waiting for the services to become healthy (up to ${WAIT_TIMEOUT}s; the first start runs database migrations) ..."
  TUI_STEP="$label"
  tui_ps_poll_reset
  while :; do
    elapsed=$((SECONDS - start))
    tui_tick
    if tui_ps_poll; then
      rows="$TUI_PS_ROWS"
      if [ -n "$rows" ]; then
        pending="$(printf '%s\n' "$rows" | while IFS='|' read -r n s h c; do tui_ps_ready "$s" "$h" "$c" || printf '%s ' "$n"; done)"
      else
        pending="$(not_ready | tr '\n' ' ')"
      fi
      if [ -z "${pending// /}" ]; then
        say "All services are up."
        tui_step_done "Services are healthy" "$elapsed"
        TUI_STEP=""
        tui_block_reset
        tui_inst_draw ""
        return 0
      fi
      if [ "$elapsed" -ge "$WAIT_TIMEOUT" ]; then
        warn "still not healthy after ${WAIT_TIMEOUT}s: $pending"
        warn "look at the logs: $(dc_hint) logs --tail 100 ${pending%% *}"
        tui_step_done "Not every service is healthy yet" "$elapsed" warn
        TUI_STEP=""
        tui_block_reset
        tui_inst_draw ""
        return 1
      fi
    fi
    tui_block_reset
    if [ -n "$rows" ]; then tui_rows_ps "$rows" "$(tui_frame)"; elif [ -n "$pending" ]; then tui_block_add "  ${C_DIM}waiting for: ${pending}${C_OFF}"; fi
    tui_inst_draw "$(tui_step_line "$(tui_frame)" "$label" "$elapsed")"
    sleep 0.05
  done
}

# After a failed step: the step, the error, the end of the log, and where the whole log is kept.
tui_fail_screen() {
  local err line what="failed"
  TUI_KEEP_LOG=true
  if [ "$TUI_INTERRUPTED" = true ]; then what="interrupted"; fi
  tui_init
  err="$(grep '^ERROR: ' "$TUI_LOG" 2>/dev/null | tail -n 1 | sed 's/^ERROR: //' || true)"
  tui_add "${C_BOLD}${C_RED}" "${TUI_BAD} ${TUI_STEP:-Installation} ${what}"
  if [ -n "$err" ]; then
    tui_blank
    while IFS= read -r line; do tui_put "$TUI_W" 0 "${C_RED}${line}"; done <<EOF
$(printf '%s\n' "$err" | fold -s -w "$TUI_W")
EOF
  fi
  tui_blank
  if [ -n "$TUI_CAUSE" ]; then
    # A container that did not start: its own log says why, compose's output does not.
    tui_put "$TUI_W" 0 "${C_DIM}${TUI_CAUSE_TITLE}:"
    while IFS= read -r line; do tui_put "$TUI_W" 0 "  ${line}"; done <<EOF
$(printf '%s\n' "$TUI_CAUSE" | tail -n 15 | tui_cut $((TUI_W - 2)))
EOF
  else
    tui_put "$TUI_W" 0 "${C_DIM}Last lines of the log:"
    while IFS= read -r line; do tui_put "$TUI_W" 0 "  ${line}"; done <<EOF
$(grep -v '^ERROR: ' "$TUI_LOG" 2>/dev/null | redact_secrets | tui_humanize | grep -v '^[[:space:]]*$' | tail -n 20 | tui_cut $((TUI_W - 2)))
EOF
  fi
  tui_blank
  tui_put "$TUI_W" 0 "Full log: ${C_BLUE}${TUI_LOG}"
  printf '\033[H\033[2J' >&5
  printf '%s\n' "$TUI_BUF" >&5
  TUI_BUF=""
  TUI_N=0
}
