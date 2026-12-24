#!/usr/bin/env bash
# shellcheck disable=SC2034 # the modules share their globals (install-core.sh): shellcheck sees one file
# Source it, do not run it: install.sh loads it (see STATTER_INSTALL_LIBS in selfhosted-common.sh).
# Screen primitives: terminal setup, keys, drawing, questions and menus.

# ---- Screens (Plane-style) ---------------------------------------------------------------------
# Drawn on fd 5 (the terminal's stderr, saved by tui_begin), read from fd 3 (see tty_open). Every
# screen is a block centered horizontally and placed a third of the way down. Once the questions
# are answered, stdout and stderr go to an install log in WORK_DIR (mode 700) and only the screens
# reach the terminal: docker output never does. A failed step shows the end of that log and keeps
# it; a finished install clears the screen and prints the plain summary, password included, into
# the normal scrollback. The pure helpers (tui_valid_*, tui_menu_move, tui_decode_esc, tui_pad_n,
# tui_top_n, tui_vis_width, tui_bar, tui_mb, tui_pull_row, tui_parse_*) are unit-tested; the rest
# is exercised through STATTER_TTY and the docker stub.

tui_utf8() {
  case "${LC_ALL:-${LC_CTYPE:-${LANG:-}}}" in *UTF-8* | *utf-8* | *UTF8* | *utf8*) return 0 ;; esac
  return 1
}

# tui_pad_n <columns> <width>: spaces in front of a line of that width to center it.
tui_pad_n() {
  local n=$(( ($1 - $2) / 2 ))
  if [ "$n" -lt 0 ]; then n=0; fi
  printf '%s' "$n"
}

# tui_top_n <rows> <height>: blank lines above a block, a third of the free space (as Plane does).
tui_top_n() {
  local n=$(( ($1 - $2) / 3 ))
  if [ "$n" -lt 0 ]; then n=0; fi
  printf '%s' "$n"
}

# tui_vis_width <text>: columns on screen; color codes take none, a UTF-8 character takes one.
tui_vis_width() {
  local LC_ALL=C
  case "$1" in *[!\ -~]*) ;; *) printf '%s' "${#1}"; return 0 ;; esac # plain ASCII
  printf '%s' "$1" | sed $'s/\033\\[[0-9;?]*[A-Za-z]//g' | LC_ALL=C tr -d '\200-\277' | wc -c | tr -d ' '
}

# tui_menu_move <key> <index> <count>: the new index; it stops at both ends.
tui_menu_move() {
  local i="$2"
  case "$1" in
    up | k) if [ "$i" -gt 0 ]; then i=$((i - 1)); fi ;;
    down | j) if [ "$i" -lt $(($3 - 1)) ]; then i=$((i + 1)); fi ;;
  esac
  printf '%s' "$i"
}

# tui_decode_esc <what followed ESC>: arrows arrive as ESC [ A or ESC O A.
tui_decode_esc() {
  case "$1" in
    "[A" | "OA") printf up ;;
    "[B" | "OB") printf down ;;
    "[C" | "OC") printf right ;;
    "[D" | "OD") printf left ;;
    *) printf esc ;;
  esac
}

tui_repeat() { # <n> <char>
  local i=0 s=""
  while [ "$i" -lt "$1" ]; do s="$s$2"; i=$((i + 1)); done
  printf '%s' "$s"
}

tui_rule() { tui_repeat "$1" "$TUI_HR"; } # <n>

tui_clock() { printf '%d:%02d' $(($1 / 60)) $(($1 % 60)); } # <seconds>

# The size comes from the terminal itself (fd 3): `tput` inside $(...) writes to a pipe and
# answers 80x24 whatever the window is.
tui_init() {
  local cols="" rows="" colors size
  size="$(stty size <&3 2>/dev/null || true)"
  case "$size" in
    [0-9]*" "[0-9]*) rows="${size% *}"; cols="${size#* }" ;;
    *)
      cols="$(tput cols 2>/dev/null || true)"
      rows="$(tput lines 2>/dev/null || true)"
      ;;
  esac
  case "$cols" in '' | *[!0-9]*) cols=80 ;; esac
  case "$rows" in '' | *[!0-9]*) rows=24 ;; esac
  if [ "$cols" -lt 20 ]; then cols=80; fi
  if [ "$rows" -lt 10 ]; then rows=24; fi
  TUI_COLS="$cols"
  TUI_ROWS="$rows"
  TUI_NARROW=false
  if [ "$cols" -lt 60 ]; then TUI_NARROW=true; TUI_W=$((cols - 2)); else TUI_W=$((cols - 4)); fi
  if [ "$TUI_W" -gt 72 ]; then TUI_W=72; fi
  C_BOLD=$'\033[1m'
  C_REV=$'\033[7m'
  C_OFF=$'\033[0m'
  if [ -z "${NO_COLOR:-}" ]; then
    colors="$(tput colors 2>/dev/null || echo 8)"
    case "$colors" in '' | *[!0-9]*) colors=8 ;; esac
    if [ "$colors" -ge 256 ]; then C_BLUE=$'\033[38;5;33m'; else C_BLUE=$'\033[94m'; fi
    C_DIM=$'\033[90m'
    C_GREEN=$'\033[32m'
    C_RED=$'\033[31m'
    C_YELLOW=$'\033[33m'
  fi
  if tui_utf8; then
    TUI_FRAMES=(⠋ ⠙ ⠹ ⠸ ⠼ ⠴ ⠦ ⠧ ⠇ ⠏); TUI_OK="✓"; TUI_BAD="✗"; TUI_FULL="█"; TUI_SHADE="░"; TUI_HR="─"; TUI_DOT="·"
  else
    TUI_FRAMES=('|' '/' '-' '\'); TUI_OK="+"; TUI_BAD="x"; TUI_FULL="#"; TUI_SHADE="-"; TUI_HR="-"; TUI_DOT="."
  fi
}

# The terminal modes are restored on every exit path (cleanup runs on EXIT, INT and TERM).
tui_begin() {
  TUI_ON=true
  exec 5>&2
  tui_init
  TUI_STTY="$(stty -g <&3 2>/dev/null || true)"
  if [ -n "$TUI_STTY" ]; then stty -echo <&3 2>/dev/null || true; fi
  trap 'TUI_RESIZED=true' WINCH
  printf '\033[?25l' >&5
}

tui_restore() {
  [ "$TUI_ON" = true ] || return 0
  printf '\033[0m\033[?25h' >&5
  if [ -n "$TUI_STTY" ]; then stty "$TUI_STTY" <&3 2>/dev/null || true; TUI_STTY=""; fi
}

# True once after the terminal changed size; the caller redraws.
tui_resized() {
  [ "$TUI_RESIZED" = true ] || return 1
  TUI_RESIZED=false
  tui_init
  return 0
}

# tui_put <block width> <unused> <text>: one line, left-aligned in a block that wide, the block
# centered on the screen.
tui_put() {
  local n=$(( (TUI_COLS - $1) / 2 )) pad
  if [ "$n" -lt 0 ]; then n=0; fi
  printf -v pad '%*s' "$n" ''
  TUI_BUF="${TUI_BUF}${pad}${3}${C_OFF}"$'\n'
  TUI_N=$((TUI_N + 1))
}
tui_add() { # <color> <text>: a line centered on its own, wrapped at word boundaries when too wide
  local w line
  w="$(tui_vis_width "$2")"
  if [ "$w" -gt $((TUI_COLS - 2)) ]; then
    while IFS= read -r line; do
      w="$(tui_vis_width "$line")"
      tui_put "$w" "$w" "${1}${line}"
    done <<EOF
$(printf '%s\n' "$2" | fold -s -w $((TUI_COLS - 2)) | sed 's/ *$//')
EOF
    return 0
  fi
  tui_put "$w" "$w" "${1}${2}"
}
tui_blank() { tui_put 0 0 ""; }

# tui_flush [inline|redraw]: draws the buffer. Default: a clean screen with the block a third of
# the way down. redraw: over the previous frame from the top (TUI_TOP lines down), each line
# cleared to its end and the rest of the screen below, so nothing flickers.
tui_flush() {
  local top=0 pre=""
  case "${1:-}" in
    inline) ;;
    redraw)
      pre="$(printf '%*s' "$TUI_TOP" '')"
      pre="${pre// /$'\033[K\n'}"
      printf '\033[H%s%s\033[J' "$pre" "${TUI_BUF//$'\n'/$'\033[K\n'}" >&5
      TUI_BUF=""
      TUI_N=0
      return 0
      ;;
    *)
      top="$(tui_top_n "$TUI_ROWS" "$TUI_N")"
      printf '\033[H\033[2J' >&5
      if [ "$top" -gt 0 ]; then printf '%*s' "$top" '' | tr ' ' '\n' >&5; fi
      ;;
  esac
  printf '%s' "$TUI_BUF" >&5
  TUI_BUF=""
  TUI_N=0
}

# The logo is the Statter mark (apps/web/public/images/logo-mark.svg) as a 20x20 bitmap; two rows
# become one line of half blocks (plain # without UTF-8). Computed once.
tui_logo() {
  local rows=() line i=0 c top bot cell s utf8=false
  if [ -z "$TUI_LOGO_CACHE" ]; then
    while IFS= read -r line; do rows+=("$line"); done <<'LOGO'
.......##########...
.....############...
...#############....
..#############.....
.#############......
#############.......
############........
###########..##.....
.#########..#####...
.########..#######..
..#######..########.
...#####..#########.
.....##..###########
........############
.......#############
......#############.
.....#############..
....#############...
...############.....
...##########.......
LOGO
    if tui_utf8; then utf8=true; fi
    while [ "$i" -lt 20 ]; do
      s=""
      c=0
      while [ "$c" -lt 20 ]; do
        top="${rows[$i]:$c:1}"
        bot="${rows[$((i + 1))]:$c:1}"
        cell=" "
        if [ "$utf8" = true ]; then
          if [ "$top" = "#" ] && [ "$bot" = "#" ]; then cell="█"
          elif [ "$top" = "#" ]; then cell="▀"
          elif [ "$bot" = "#" ]; then cell="▄"; fi
        elif [ "$top" = "#" ] || [ "$bot" = "#" ]; then
          cell="#"
        fi
        s="$s$cell"
        c=$((c + 1))
      done
      TUI_LOGO_CACHE="$TUI_LOGO_CACHE$s"$'\n'
      i=$((i + 2))
    done
  fi
  # Not ${TUI_LOGO_CACHE%$'\n'} in the here-document: bash 3.2 does not expand $'' there.
  while IFS= read -r line; do
    if [ -n "$line" ]; then tui_put 20 20 "${C_BLUE}${line}"; fi
  done <<EOF
$TUI_LOGO_CACHE
EOF
}

# Sets TUI_KEY to enter, bksp, up, down, left, right, esc, the character typed, or tick (a second
# passed without a key on a real terminal, so a resized screen gets redrawn).
tui_readkey() {
  local c="" rest="" more=""
  TUI_KEY=""
  if [ -z "${STATTER_TTY:-}" ]; then
    if ! IFS= read -rsn1 -t 1 c <&3; then TUI_KEY=tick; return 0; fi
  else
    IFS= read -rsn1 c <&3 || return 1
  fi
  case "$c" in
    "" | $'\r') TUI_KEY=enter ;;
    $'\177' | $'\b') TUI_KEY=bksp ;;
    $'\033')
      IFS= read -rsn2 -t 1 rest <&3 || true
      case "$rest" in "["[0-9]) IFS= read -rsn1 -t 1 more <&3 || true ;; esac
      TUI_KEY="$(tui_decode_esc "$rest")"
      ;;
    *) TUI_KEY="$c" ;;
  esac
}

tui_eof() { die "the terminal input was closed before the questions were answered"; }

# tui_mask <secret|url> <text>: what the field shows. A secret is all stars; a URL keeps
# everything but its password (from the ":" after the user name to the last "@", or to the end
# while the "@" is not typed yet).
tui_mask() {
  local s="$2" head rest user tail=""
  case "$1" in
    secret) printf '%s' "${s//?/*}"; return 0 ;;
  esac
  case "$s" in *://*:*) ;; *) printf '%s' "$s"; return 0 ;; esac
  head="${s%%://*}://"
  rest="${s#*://}"
  case "${rest%%:*}" in */* | *@*) printf '%s' "$s"; return 0 ;; esac
  user="${rest%%:*}"
  rest="${rest#*:}"
  case "$rest" in *@*) tail="@${rest##*@}"; rest="${rest%@*}" ;; esac
  printf '%s%s:%s%s' "$head" "$user" "${rest//?/*}" "$tail"
}

# tui_ask <title> <hint> <validator|-> <error> [secret|url|-] [required]: the answer in
# REPLY_VALUE; empty is accepted unless "required". A validator may leave a more precise reason
# in TUI_VALID_ERR. Typed text is never echoed by the terminal (stty -echo); secret and url
# fields show it masked.
tui_ask() {
  local title="$1" hint="$2" check="$3" error="$4" mask="${5:--}" required="${6:-}" val="" err="" shown pad w line draw=true
  while :; do
    if [ "$draw" = true ]; then
      w=44
      case "$mask" in url) w=60 ;; esac
      if [ "$w" -gt $((TUI_COLS - 4)) ]; then w=$((TUI_COLS - 4)); fi
      shown="$val"
      if [ "$mask" != - ]; then shown="$(tui_mask "$mask" "$val")"; fi
      if [ "${#shown}" -gt $((w - 4)) ]; then shown="${shown:$((${#shown} - (w - 4)))}"; fi
      pad=$((w - 3 - ${#shown}))
      while IFS= read -r line; do tui_add "$C_BOLD" "$line"; done <<EOF
$title
EOF
      tui_blank
      tui_put "$w" "$w" "${C_BLUE}>${C_OFF} ${shown}${C_REV} ${C_OFF}$(printf '%*s' "$pad" '')"
      tui_put "$w" "$w" "${C_DIM}$(tui_rule "$w")"
      while IFS= read -r line; do tui_add "$C_DIM" "$line"; done <<EOF
$(printf '%s\n' "$hint" | fold -s -w "$TUI_W" | sed 's/ *$//')
EOF
      if [ -n "$err" ]; then
        tui_blank
        while IFS= read -r line; do tui_add "$C_RED" "$line"; done <<EOF
$(printf '%s\n' "$err" | fold -s -w "$TUI_W" | sed 's/ *$//')
EOF
      fi
      tui_flush
    fi
    draw=true
    tui_readkey || tui_eof
    case "$TUI_KEY" in
      enter)
        if [ -z "$val" ]; then
          if [ "$required" = required ]; then err="This one is needed."; continue; fi
          break
        fi
        TUI_VALID_ERR=""
        if [ "$check" = - ] || "$check" "$val"; then break; fi
        err="${TUI_VALID_ERR:-$error}"
        ;;
      bksp) val="${val%?}"; err="" ;;
      tick) if ! tui_resized; then draw=false; fi ;;
      [[:graph:]]) if [ "${#val}" -lt 1024 ]; then val="$val$TUI_KEY"; fi; err="" ;;
    esac
  done
  REPLY_VALUE="$val"
}

# tui_wrap <width> <text>: the text broken at spaces into lines of at most that many characters.
tui_wrap() {
  printf '%s\n' "$2" | fold -s -w "$1" | sed 's/ *$//'
}

# tui_menu <title> [<default index>] -- <label> <description> [...]: the index in TUI_CHOICE. The
# title may hold several lines.
tui_menu() {
  local title="$1" items=() wrapped=() n idx=0 i w ww dw mw=3 label mark col line draw=true
  shift
  if [ "$1" != -- ]; then idx="$1"; shift; fi
  shift
  items=("$@")
  n=$(( ${#items[@]} / 2 ))
  if tui_utf8; then mw=1; fi
  while :; do
    if [ "$draw" = true ]; then
      # Descriptions wrap at word boundaries inside the block (at most TUI_W wide, so never wider
      # than the terminal) and sit under the label's text. The block is as wide as its widest line.
      ww="$TUI_W"
      if [ "$ww" -gt $((TUI_COLS - 2)) ]; then ww=$((TUI_COLS - 2)); fi
      dw=$((ww - mw - 1))
      w="$TUI_MENU_MINW"
      if [ "$w" -gt "$ww" ]; then w="$ww"; fi
      i=0
      while [ "$i" -lt "$n" ]; do
        label="${items[$((i * 2))]}"
        wrapped[$i]="$(tui_wrap "$dw" "${items[$((i * 2 + 1))]}")"
        if [ $((mw + 1 + ${#label})) -gt "$w" ]; then w=$((mw + 1 + ${#label})); fi
        while IFS= read -r line; do
          if [ $((mw + 1 + ${#line})) -gt "$w" ]; then w=$((mw + 1 + ${#line})); fi
        done <<EOF
${wrapped[$i]}
EOF
        i=$((i + 1))
      done
      if [ "$w" -gt "$ww" ]; then w="$ww"; fi
      # TUI_MENU_PRE: a function that draws lines above the title (configure's table of changes).
      if [ -n "$TUI_MENU_PRE" ]; then "$TUI_MENU_PRE"; fi
      col="$C_BOLD"
      while IFS= read -r line; do tui_add "$col" "$line"; col=""; done <<EOF
$title
EOF
      tui_blank
      i=0
      while [ "$i" -lt "$n" ]; do
        label="${items[$((i * 2))]}"
        if [ "$i" -eq "$idx" ]; then
          col="$C_BLUE"
          if tui_utf8; then mark="●"; else mark="(*)"; fi
        else
          col=""
          if tui_utf8; then mark="○"; else mark="( )"; fi
        fi
        tui_put "$w" 0 "${col}${mark} ${label}"
        while IFS= read -r line; do
          tui_put "$w" 0 "${C_DIM}$(printf '%*s' $((mw + 1)) '')${line}"
        done <<EOF
${wrapped[$i]}
EOF
        i=$((i + 1))
      done
      tui_blank
      tui_add "$C_DIM" "Use the up/down arrows (or j/k), then press Enter."
      tui_flush
    fi
    draw=true
    tui_readkey || tui_eof
    case "$TUI_KEY" in
      enter) break ;;
      up | down | j | k) idx="$(tui_menu_move "$TUI_KEY" "$idx" "$n")" ;;
      tick) if ! tui_resized; then draw=false; fi ;;
    esac
  done
  TUI_CHOICE="$idx"
}

# tui_confirm <question> <y|n>: ask_yes_no while the install screen is up.
# TUI_YES_DESC / TUI_NO_DESC: what Yes and No do, for this one question.
tui_confirm() {
  local q="$1" def=1 yes="${TUI_YES_DESC:-Go on.}" no="${TUI_NO_DESC:-Stop here.}"
  TUI_YES_DESC=""; TUI_NO_DESC=""
  q="$(tui_tilde "${q% \[y/N\]}")"; q="${q% \[Y/n\]}"
  if [ "$2" = y ]; then def=0; fi
  tui_menu "$(printf '%s\n' "$q" | fold -s -w "$TUI_W" | sed 's/ *$//')" "$def" -- \
    "Yes" "$yes" \
    "No" "$no"
  TUI_DIRTY=true
  [ "$TUI_CHOICE" -eq 0 ]
}

# tui_lines <text>: lines into a block TUI_W wide, each wrapped. The first character says how:
# "#" a heading, "!" a warning, "+" done, "x" failed, "-" dim, ">" a URL or command; any other
# line is plain (an indented one keeps its indent). An empty line is a blank one.
tui_lines() {
  local line kind text c pfx sub first ind
  while IFS= read -r line; do
    kind="${line:0:1}"
    text="${line:1}"
    case "$kind" in
      "") tui_blank; continue ;;
      "#") c="$C_BOLD"; pfx="" ;;
      "!") c="$C_YELLOW"; pfx="! " ;;
      "+") c="$C_GREEN"; pfx="$TUI_OK " ;;
      x) c="$C_RED"; pfx="$TUI_BAD " ;;
      -) c="$C_DIM"; pfx="" ;;
      ">") c="$C_BLUE"; pfx="  " ;;
      *) c=""; pfx=""; text="$line" ;;
    esac
    first=true
    ind="$(printf '%*s' "${#pfx}" '')"
    while IFS= read -r sub; do
      if [ "$first" = true ]; then tui_put "$TUI_W" 0 "${c}${pfx}${sub}"; first=false; else tui_put "$TUI_W" 0 "${c}${ind}${sub}"; fi
    done <<EOF
$(tui_wrap $((TUI_W - ${#pfx})) "$text")
EOF
  done <<EOF
$1
EOF
}

TUI_INFO=""
tui_info_pre() { tui_lines "$TUI_INFO"; tui_blank; }

# tui_choose <info> <title> [<default>] -- <label> <description> ...: a menu under an explanation.
tui_choose() {
  TUI_INFO="$1"
  shift
  TUI_MENU_PRE=tui_info_pre
  TUI_MENU_MINW="$TUI_W"
  tui_menu "$@"
  TUI_MENU_PRE=""
  TUI_MENU_MINW=0
  TUI_INFO=""
  TUI_DIRTY=true
}

# tui_quit <message>: leaves the screens on a choice that changes nothing, then says so.
tui_quit() {
  tui_stop_bg
  tui_capture_end
  tui_leave
  say "$1"
  exit 0
}

# tui_yes_no <title> <y|n> <yes description> <no description>: a Yes/No switch; Enter takes the
# default. True for Yes.
tui_yes_no() {
  local def=1
  if [ "$2" = y ]; then def=0; fi
  tui_menu "$(printf '%s\n' "$1" | fold -s -w "$TUI_W" | sed 's/ *$//')" "$def" -- "Yes" "$3" "No" "$4"
  [ "$TUI_CHOICE" -eq 0 ]
}

# Screens only for what the flags did not answer, and only for a new .env (see tui_flow).
tui_terminal_ok() {
  [ "$TTY_OK" = true ] || return 1
  [ "$DRY_RUN" != true ] || return 1
  case "${TERM:-dumb}" in dumb | "") return 1 ;; esac
  if [ -z "${STATTER_TTY:-}" ] && [ ! -t 2 ]; then return 1; fi
  return 0
}

# From here on the screen is ours: stdout and stderr go to the install log.
tui_capture_begin() {
  make_work_dir
  TUI_LOG="$WORK_DIR/install.log"
  : >"$TUI_LOG"
  exec 6>&1 >>"$TUI_LOG" 2>&1
  TUI_CAPTURE=true
}

tui_capture_end() {
  [ "$TUI_CAPTURE" = true ] || return 0
  exec 1>&6 2>&5 6>&-
  TUI_CAPTURE=false
}

# A log line as a person reads it: compose's JSON progress becomes "id text status".
tui_humanize() {
  sed -e 's/^{"id":"\([^"]*\)"\(,"parent_id":"[^"]*"\)\{0,1\},"text":"\([^"]*\)"\(,"status":"\([^"]*\)"\)\{0,1\}.*/\1 \3 \5/' \
    -e $'s/\033\\[[0-9;?]*[A-Za-z]//g' -e 's/\r//g'
}

tui_cut() { # <width>: stdin lines cut to that many characters
  awk -v w="$1" '{ if (length($0) > w) $0 = substr($0, 1, w - 3) "..."; print }'
}

tui_tilde() { # <text>: $HOME at the front of a path becomes ~
  local s="$1"
  if [ -n "${HOME:-}" ] && [ "$HOME" != / ]; then s="${s//$HOME\//~/}"; fi
  printf '%s' "$s"
}

# tui_fit <width> <text>: long values lose their middle, so both ends stay readable.
tui_fit() {
  local w="$1" s="$2" keep
  if [ "${#s}" -le "$w" ]; then printf '%s' "$s"; return 0; fi
  keep=$(( (w - 3) / 2 ))
  printf '%s...%s' "${s:0:$keep}" "${s:$((${#s} - (w - 3 - keep)))}"
}

# The final screen, built from the same parts as the questions: a label, "> value", a rule.
tui_field() { # <label> <value> [<value color>]
  local vw
  if [ "$TUI_FIELD_LW" -eq 0 ]; then
    vw=$((TUI_FW - 2))
    tui_put "$TUI_FW" 0 "${C_DIM}$1"
    tui_put "$TUI_FW" 0 "${C_BLUE}>${C_OFF} ${3:-}$(tui_fit "$vw" "$2")"
  else
    vw=$((TUI_FW - TUI_FIELD_LW - 2))
    tui_put "$TUI_FW" 0 "${C_DIM}$(printf '%-*s' "$TUI_FIELD_LW" "$1")${C_BLUE}>${C_OFF} ${3:-}$(tui_fit "$vw" "$2")"
  fi
  if [ "$TUI_COMPACT" -eq 0 ]; then tui_put "$TUI_FW" 0 "${C_DIM}$(tui_rule "$TUI_FW")"; fi
}

tui_row() { # <label> <value> [<value color>]: a compact field, no rule
  local lw=10 vw
  if [ "$TUI_FIELD_LW" -eq 0 ]; then lw=9; fi
  vw=$((TUI_FW - lw))
  tui_put "$TUI_FW" 0 "${C_DIM}$(printf '%-*s' "$lw" "$1")${C_OFF}${3:-}$(tui_fit "$vw" "$2")"
}

tui_note() { # <color> <text>: wrapped to the field width (one cut line on a short screen)
  local line
  if [ "$TUI_COMPACT" -ge 2 ]; then tui_put "$TUI_FW" 0 "${1}$(tui_fit "$TUI_FW" "$2")"; return 0; fi
  while IFS= read -r line; do tui_put "$TUI_FW" 0 "${1}${line}"; done <<EOF
$(printf '%s\n' "$2" | fold -s -w "$TUI_FW" | sed 's/ *$//')
EOF
}

# Clears the screens before plain text (a decline, nothing to change, a dry run).
tui_leave() {
  [ "$TUI_ON" = true ] || return 0
  printf '\033[H\033[2J' >&5
  tui_restore
  TUI_ON=false
}

tui_padr() { # <width> <text>: the text, padded with spaces to that many columns
  local p
  p=$(( $1 - $(tui_vis_width "$2") ))
  if [ "$p" -lt 0 ]; then p=0; fi
  printf '%s%*s' "$2" "$p" ''
}

tui_note_w() { # <width> <color> <text>: wrapped into a block that wide
  local line
  while IFS= read -r line; do tui_put "$1" 0 "${2}${line}"; done <<EOF
$(printf '%s\n' "$3" | fold -s -w "$1" | sed 's/ *$//')
EOF
}
