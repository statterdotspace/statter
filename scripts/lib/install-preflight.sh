#!/usr/bin/env bash
# shellcheck disable=SC2034 # the modules share their globals (install-core.sh): shellcheck sees one file
# Source it, do not run it: install.sh loads it (see STATTER_INSTALL_LIBS in selfhosted-common.sh).
# Checks before anything changes: platform, tools, RAM, ports, Docker and the DNS of the domain.

check_platform() {
  case "$(uname -s)" in
    Linux) ;;
    Darwin)
      if [ "$LOCAL" != true ] && [ "$DRY_RUN" != true ]; then
        die "macOS is only supported with --local or --dry-run. Run the installer on a Linux server."
      fi
      ;;
    *) die "unsupported OS: $(uname -s)" ;;
  esac
}

check_tools() {
  have openssl || problem "openssl is required"
  if [ "$LOCAL" != true ]; then have curl || problem "curl is required"; fi
}

check_memory() {
  local mb=""
  if [ -r /proc/meminfo ]; then
    mb="$(awk '/^MemTotal:/ {print int($2 / 1024)}' /proc/meminfo)"
  elif have sysctl; then
    mb="$(sysctl -n hw.memsize 2>/dev/null | awk '{print int($1 / 1048576)}')"
  fi
  if [ -z "$mb" ]; then preflight_note "Could not read the amount of RAM; Statter needs about 2 GB."; return 0; fi
  if [ "$mb" -lt 1800 ]; then preflight_warn "Only ${mb} MB of RAM; Statter needs about 2 GB and may be killed or fail to build."; fi
}

port_busy() { # 0 busy, 1 free, 2 unknown
  if have ss; then
    ss -ltn 2>/dev/null | awk -v p=":$1" 'NR > 1 && $4 ~ (p "$") {f = 1} END {exit !f}' && return 0
    return 1
  fi
  if have lsof; then
    [ -n "$(lsof -nP -iTCP:"$1" -sTCP:LISTEN -t 2>/dev/null)" ] && return 0
    return 1
  fi
  return 2
}

# The ports a new .env gets, as STATTER_HTTP_PORT / STATTER_HTTPS_PORT / STATTER_PUBLIC_PORT.
# Behind your own proxy: the quick-start ports (80/443 stay with that proxy), and no port in the
# public URLs, which the proxy serves on its standard port.
install_ports() {
  if [ "$BEHIND_PROXY" = true ]; then
    statter_ports_for "" "$HTTP_PORT" "$HTTPS_PORT"
    STATTER_PUBLIC_PORT=""
  else
    statter_ports_for "$DOMAIN" "$HTTP_PORT" "$HTTPS_PORT"
  fi
}

# Runs only for a new .env (or --force), so the ports are the ones about to be written.
check_ports() {
  local port rc busy="" flags="" unknown=false
  docker_enabled || return 0
  install_ports
  for port in "$STATTER_HTTP_PORT" "$STATTER_HTTPS_PORT"; do
    rc=0
    port_busy "$port" || rc=$?
    case "$rc" in
      0)
        # Held by this very project (an earlier install the installer recreates): nothing to say.
        if port_is_ours "$port"; then continue; fi
        if [ -n "$DOMAIN" ] && [ "$BEHIND_PROXY" != true ]; then
          problem "port $port is already in use; certificates need 80 and 443 free (find it: ss -ltnp | grep :$port)"
        else
          busy="${busy:+$busy }$port"
          if [ "$port" = "$STATTER_HTTP_PORT" ]; then flags="${flags:+$flags }--http-port"; else flags="${flags:+$flags }--https-port"; fi
        fi
        ;;
      2) unknown=true ;;
    esac
  done
  if [ "$unknown" = true ]; then preflight_note "Neither ss nor lsof found; could not check the ports."; fi
  # shellcheck disable=SC2086
  set -- $busy
  case "$#" in
    1) preflight_warn "Port $1 is in use by another program. Choose another with $flags, or change it later: statter configure." ;;
    2) preflight_warn "Ports $1 and $2 are in use by another program. Choose others with --http-port and --https-port, or change them later: statter configure." ;;
  esac
  if [ "$#" -gt 0 ]; then PREFLIGHT_STOP=true; fi
}

# The published ports of this project's running containers, as `docker ps` prints them.
project_ports() {
  have docker || return 0
  docker ps --filter "label=com.docker.compose.project=$(statter_compose_project "$COMPOSE_FILE")" --format '{{.Ports}}' 2>/dev/null || true
}

port_is_ours() {
  local ports
  ports="$(project_ports)"
  printf '%s\n' "$ports" | grep -Eq ":$1->"
}

# With the screens up: what preflight_warn held back, on its own screen. A busy port stops by
# default (`up` would fail on it anyway); anything else carries on by default.
preflight_review() {
  local def=0 line
  PREFLIGHT_DONE=true
  if [ "$TUI_CAPTURE" != true ] || [ -z "$PREFLIGHT" ]; then return 0; fi
  if [ "$PREFLIGHT_STOP" = true ]; then def=1; fi
  TUI_MENU_PRE=preflight_pre
  TUI_MENU_MINW="$TUI_W"
  tui_menu "Continue?" "$def" -- \
    "Continue anyway" "Install with these problems; a step may fail." \
    "Stop" "Nothing is installed or changed."
  TUI_MENU_PRE=""
  TUI_MENU_MINW=0
  TUI_DIRTY=true
  if [ "$TUI_CHOICE" -eq 0 ]; then return 0; fi
  TUI_STEP="Before we start"
  line="$(printf '%s\n' "$PREFLIGHT" | head -n 1)"
  die "stopped: nothing was installed. $line"
}

# The findings above the question: a heading, then one wrapped paragraph per finding.
preflight_pre() {
  local msg line first
  tui_put "$TUI_W" 0 "${C_BOLD}Before we start"
  tui_blank
  while IFS= read -r msg; do
    first=true
    while IFS= read -r line; do
      if [ "$first" = true ]; then tui_put "$TUI_W" 0 "${C_YELLOW}! ${line}"; first=false; else tui_put "$TUI_W" 0 "${C_YELLOW}  ${line}"; fi
    done <<EOF
$(tui_wrap $((TUI_W - 2)) "$msg")
EOF
  done <<EOF
$PREFLIGHT
EOF
  tui_blank
}

# ---- Validating the domain ----------------------------------------------------------------------
# After the domain is known and before .env is written: do APP_DOMAIN and STATUS_DOMAIN point at
# this server? Only the system resolver is asked (statter_dns_addrs) and compared with the
# addresses of this machine's interfaces; no outside service learns this server's address. Never
# blocking by itself: no tool, a timeout or a server behind NAT is a warning; records pointing
# elsewhere ask on a terminal (Enter = check again) and are a warning without one.
DNS_ROWS=""
DNS_STATE=""
DNS_LOCAL=""

# Nothing to check for localhost, an IP address or a dry run.
dns_wanted() {
  [ -n "$DOMAIN" ] || return 1
  case "$DOMAIN" in localhost | *.localhost) return 1 ;; esac
  if statter_valid_ipv4 "$DOMAIN" || statter_valid_ipv6 "$DOMAIN"; then return 1; fi
  if [ "$DRY_RUN" = true ]; then plan "check that $DOMAIN and status.$DOMAIN resolve$([ "$BEHIND_PROXY" = true ] || printf ' to this server')"; return 1; fi
  return 0
}

# dns_check: DNS_ROWS (name|state|addresses), DNS_STATE (ok, mismatch, unknown, soft) and
# DNS_LOCAL. Row states: ok, resolves (behind a proxy: not compared), missing, other (points
# elsewhere), nat (elsewhere, but this server has no public address to compare), notool, timeout.
dns_check() {
  local name addrs rc state a public=false nl=$'\n'
  DNS_ROWS=""
  DNS_STATE=ok
  DNS_LOCAL="$(statter_local_addrs)"
  for a in $DNS_LOCAL; do if statter_public_addr "$a"; then public=true; fi; done
  for name in "$DOMAIN" "status.$DOMAIN"; do
    rc=0
    addrs="$(statter_dns_addrs "$name")" || rc=$?
    case "$rc" in
      2) state=notool ;;
      3) state="timeout" ;;
      *)
        if [ -z "$addrs" ]; then
          state=missing
        elif [ "$BEHIND_PROXY" = true ]; then
          state=resolves
        else
          state=ok
          for a in $addrs; do
            printf '%s\n' "$DNS_LOCAL" | grep -qxF "$a" || state=other
          done
          if [ "$state" = other ] && [ "$public" != true ]; then state=nat; fi
        fi
        ;;
    esac
    DNS_ROWS="$DNS_ROWS$name|$state|$(printf '%s' "$addrs" | tr '\n' ' ' | sed 's/ *$//')$nl"
  done
  if [ "$BEHIND_PROXY" = true ]; then
    case "$DNS_ROWS" in *"|missing|"*) DNS_STATE=soft ;; *"|notool|"* | *"|timeout|"*) DNS_STATE=unknown ;; esac
  else
    case "$DNS_ROWS" in
      *"|missing|"* | *"|other|"*) DNS_STATE=mismatch ;;
      *"|notool|"* | *"|timeout|"* | *"|nat|"*) DNS_STATE=unknown ;;
    esac
  fi
  return 0
}

dns_public_local() { # this server's public addresses, space-separated
  local a out=""
  for a in $DNS_LOCAL; do if statter_public_addr "$a"; then out="${out:+$out }$a"; fi; done
  printf '%s' "$out"
}

# dns_row_text <state> <addresses>: what a row says after the name.
dns_row_text() {
  case "$1" in
    ok) printf '%s (this server)' "$2" ;;
    resolves) printf '%s (your proxy; not compared)' "$2" ;;
    missing) printf 'no A/AAAA record' ;;
    other) printf '%s, not this server' "$2" ;;
    nat) printf '%s (cannot compare: this server has only private addresses)' "$2" ;;
    notool) printf 'not checked: no dig, host or getent here' ;;
    timeout) printf 'not checked: the DNS resolver did not answer in time' ;;
  esac
}

# dns_records: the records to create, one per line ("A name address").
dns_records() {
  local name pub a t
  pub="$(dns_public_local)"
  for name in "$DOMAIN" "status.$DOMAIN"; do
    if [ -z "$pub" ]; then printf 'A %s %s\n' "$name" "<this server's public IPv4>"; continue; fi
    for a in $pub; do
      t=A
      case "$a" in *:*) t=AAAA ;; esac
      printf '%s %s %s\n' "$t" "$name" "$a"
    done
  done
}

# The findings above the question (TUI_INFO for tui_info_pre).
dns_info() {
  local name state addrs mark rec nl=$'\n' text
  text="#Validating domain$nl"
  while IFS='|' read -r name state addrs; do
    [ -n "$name" ] || continue
    case "$state" in ok | resolves) mark="+" ;; *) mark="!" ;; esac
    text="$text$mark$name: $(dns_row_text "$state" "$addrs")$nl"
  done <<EOF
$DNS_ROWS
EOF
  text="$text$nl-This server: $(printf '%s' "${DNS_LOCAL:-no address found}" | tr '\n' ' ' | sed 's/ *$//')$nl"
  if [ "$DNS_STATE" = mismatch ]; then
    text="${text}Create these records at your DNS provider (and remove ones that point elsewhere):$nl"
    while IFS= read -r rec; do
      [ -n "$rec" ] && text="$text  $rec$nl"
    done <<EOF
$(dns_records)
EOF
    text="$text-Caddy requests the certificates once both names point here and ports 80 and 443 are open. New records can take a while to show up.$nl"
  fi
  printf '%s' "$text"
}

# The plain-text report: one line per name, the records when they do not fit.
dns_report_text() {
  local name state addrs word
  say "DNS check for $DOMAIN and status.$DOMAIN (local resolver):"
  while IFS='|' read -r name state addrs; do
    [ -n "$name" ] || continue
    case "$state" in ok | resolves) word=ok ;; missing) word=missing ;; other) word=elsewhere ;; *) word=unknown ;; esac
    say "  $(printf '%-9s' "$word") $name: $(dns_row_text "$state" "$addrs")"
  done <<EOF
$DNS_ROWS
EOF
  say "  This server: $(printf '%s' "${DNS_LOCAL:-no address found}" | tr '\n' ' ' | sed 's/ *$//')"
  if [ "$DNS_STATE" = mismatch ]; then
    say "Create these DNS records (and remove ones that point elsewhere):"
    dns_records | sed 's/^/  /'
  fi
}

# One warning line for the log / stderr, by state.
dns_warning() {
  case "$DNS_STATE" in
    mismatch) printf 'DNS of %s and status.%s does not point at this server yet: certificates are issued once it does (statter domain set %s --check-dns checks again)' "$DOMAIN" "$DOMAIN" "$DOMAIN" ;;
    soft) printf 'DNS: %s or status.%s does not resolve yet: point both at your reverse proxy' "$DOMAIN" "$DOMAIN" ;;
    unknown) printf 'Could not confirm that %s and status.%s point at this server (%s). Make sure they do: certificates need it' "$DOMAIN" "$DOMAIN" \
      "$(printf '%s\n' "$DNS_ROWS" | awk -F'|' '$2 == "notool" {print "no dig, host or getent"; exit} $2 == "timeout" {print "the resolver did not answer"; exit} $2 == "nat" {print "this server has only private addresses, e.g. behind NAT"; exit}')" ;;
  esac
}

validate_domain() {
  dns_wanted || return 0
  if [ "$TUI_CAPTURE" = true ]; then validate_domain_screens; return 0; fi
  say "Validating domain ..."
  while :; do
    dns_check
    dns_report_text
    case "$DNS_STATE" in
      ok) return 0 ;;
      soft | unknown) preflight_warn "$(dns_warning)."; return 0 ;;
    esac
    # Records point elsewhere. On a terminal: ask, Enter checks again; without one: a warning.
    if [ "$TTY_OK" != true ]; then warn "$(dns_warning)."; return 0; fi
    printf '%s ' "DNS does not point at this server yet. [c] continue anyway, [s] stop, Enter = check again:" >&2
    if ! IFS= read -r REPLY_VALUE <&3; then warn "$(dns_warning)."; return 0; fi
    case "$REPLY_VALUE" in
      c | C | continue) warn "$(dns_warning)."; return 0 ;;
      s | S | stop) die "stopped: nothing was installed. Point $DOMAIN and status.$DOMAIN at this server, then run the installer again" ;;
    esac
  done
}

validate_domain_screens() {
  local label="Validating domain"
  while :; do
    TUI_STEP="$label"
    tui_fg "$label" "" dns_check
    case "$DNS_STATE" in
      ok)
        if [ "$BEHIND_PROXY" = true ]; then tui_step_done "Domain $DOMAIN resolves (to your proxy)" ""
        else tui_step_done "Domain $DOMAIN points at this server" ""; fi
        return 0
        ;;
      soft) warn "$(dns_warning)."; tui_step_done "Domain $DOMAIN does not resolve yet (your proxy)" "" warn; return 0 ;;
      unknown) preflight_warn "$(dns_warning)."; tui_step_done "Domain $DOMAIN: DNS not confirmed" "" warn; return 0 ;;
    esac
    dns_report_text
    tui_choose "$(dns_info)" "Continue?" 2 -- \
      "Continue anyway" "Install now; the certificates follow once DNS points here." \
      "Stop" "Nothing is installed or changed." \
      "Check again" "After you have changed the records."
    case "$TUI_CHOICE" in
      0) warn "$(dns_warning)."; tui_step_done "Domain $DOMAIN does not point at this server yet" "" warn; return 0 ;;
      1) TUI_STEP="$label"; die "stopped: nothing was installed. Point $DOMAIN and status.$DOMAIN at this server, then run the installer again" ;;
    esac
  done
}

check_writable() {
  if [ "$DRY_RUN" = true ]; then return 0; fi
  mkdir -p "$DIR" 2>/dev/null || die "cannot create $DIR (try sudo, or --dir in your home directory)"
  [ -w "$DIR" ] || die "no write access to $DIR"
}

install_docker() {
  [ "$(id -u)" -eq 0 ] || { problem "installing Docker needs root: re-run with sudo"; return 0; }
  have curl || { problem "curl is required to download the Docker installer"; return 0; }
  if [ "$DRY_RUN" = true ]; then
    plan "download https://get.docker.com and run it (installs Docker Engine and the compose plugin)"
    return 0
  fi
  make_work_dir
  say "Installing Docker with the official script from https://get.docker.com ..."
  fetch https://get.docker.com "$WORK_DIR/get-docker.sh"
  sh "$WORK_DIR/get-docker.sh"
}

check_docker() {
  docker_enabled || { say "[skip-docker] docker checks skipped"; return 0; }
  if ! have docker; then
    if [ "$TUI_CAPTURE" = true ]; then
      tui_install_docker
    elif [ "$INSTALL_DOCKER" = true ] || ask_yes_no "Docker is not installed. Install it with the official script from https://get.docker.com? [y/N]" n; then
      install_docker
      if [ "$DRY_RUN" = true ]; then return 0; fi
    else
      problem "docker is not installed. Install it (https://docs.docker.com/engine/install/) or re-run with --install-docker"
      return 0
    fi
  fi
  # docker_trouble: on the screens "Check again" comes back here (true); in plain text it is
  # problem() as before (false).
  while :; do
    if ! docker compose version >/dev/null 2>&1; then
      docker_trouble compose "the 'docker compose' plugin is missing (https://docs.docker.com/compose/install/linux/)" && continue
      return 0
    fi
    if ! compose_version_ok; then
      docker_trouble old "docker compose $(compose_version) is too old: 2.20.2 or newer is needed (optional depends_on of the bundled database/redis). Update Docker: https://docs.docker.com/compose/install/linux/" && continue
    fi
    if ! docker info >/dev/null 2>&1; then
      docker_trouble daemon "cannot talk to the Docker daemon. Is it running? Are you root or in the 'docker' group?" && continue
    fi
    return 0
  done
}

# The screen before Docker is installed: what happens, from where, as whom. Stop by default.
tui_install_docker() {
  local nl=$'\n'
  if [ "$INSTALL_DOCKER" != true ]; then
    tui_choose "#Docker is not installed$nl${nl}Statter runs as a set of Docker containers: it needs Docker Engine with the Compose plugin (2.20.2 or newer).$nl${nl}The installer can set it up with Docker's official convenience script:$nl>https://get.docker.com$nl-It is downloaded over HTTPS into a private temporary directory and run as root with sh (never through eval). It adds Docker's package repository to this system and installs Docker Engine, the CLI, containerd and the Compose plugin. Its output goes to the install log.$nl${nl}-Or install Docker yourself (https://docs.docker.com/engine/install/) and run this installer again.$(
      [ "$(id -u)" -eq 0 ] || printf '%s' "$nl$nl!Installing Docker needs root: this installer does not run as root, so re-run it with sudo.")" \
      "Install Docker now?" 1 -- \
      "Install Docker" "Download https://get.docker.com and run it as root." \
      "Stop" "Nothing is downloaded, installed or changed."
    if [ "$TUI_CHOICE" -ne 0 ]; then
      die "stopped: docker is not installed. Install it (https://docs.docker.com/engine/install/) or re-run with --install-docker"
    fi
  fi
  [ "$(id -u)" -eq 0 ] || die "installing Docker needs root: re-run the installer with sudo"
  have curl || die "curl is required to download the Docker installer"
  tui_job "Installing Docker" "Docker installed" plain install_docker \
    || die "installing Docker failed; the end of its output is below. Install it by hand: https://docs.docker.com/engine/install/"
  have docker || die "the Docker installer finished, but there is no docker command; see the log"
}

# docker_trouble <compose|old|daemon> <plain message>: on the screens a screen with the reason and a
# hint, "Check again" (default; true) or "Stop"; otherwise problem().
docker_trouble() {
  local nl=$'\n' info
  if [ "$TUI_CAPTURE" != true ]; then problem "$2"; return 1; fi
  case "$1" in
    compose) info="#Docker Compose is missing$nl${nl}Docker is installed, but the Compose plugin (docker compose) is not.$nl-Install the docker-compose-plugin package:$nl>https://docs.docker.com/compose/install/linux/" ;;
    old) info="#Docker Compose is too old$nl${nl}This Docker has Compose $(compose_version); Statter needs 2.20.2 or newer (the bundled database and Redis are optional dependencies).$nl-Update Docker and its Compose plugin:$nl>https://docs.docker.com/engine/install/" ;;
    daemon)
      # Read first: under pipefail `docker info | grep -q` takes docker's failure for grep's.
      info="$(docker info 2>&1 || true)"
      if printf '%s\n' "$info" | grep -qi 'permission denied'; then
        info="#Docker refuses this user$nl${nl}Docker is running, but $(id -un 2>/dev/null || echo 'this user') may not use it.$nl-Run the installer with sudo, or add the user to the docker group (that is as good as root), then sign out and in again:$nl>sudo usermod -aG docker \$USER"
      else
        info="#The Docker daemon is not running$nl${nl}Docker is installed, but its daemon does not answer.$nl-Start it (and at every boot):$nl>sudo systemctl enable --now docker$nl-Docker Desktop: start the app and wait until it says it is running."
      fi
      ;;
  esac
  tui_choose "$info" "Fix it, then check again." 0 -- \
    "Check again" "After you have fixed it, in another terminal." \
    "Stop" "Nothing is installed or changed."
  [ "$TUI_CHOICE" -eq 0 ] && return 0
  die "stopped: $2"
}

compose_version() { docker compose version --short 2>/dev/null | head -n 1 | sed 's/^v//'; }

# compose_version_ok [version]: 2.20.2 or newer. An unreadable version passes (compose itself
# then names the problem).
compose_version_ok() {
  local v="${1:-$(compose_version)}" major minor patch
  printf '%s' "$v" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+' || return 0
  major="${v%%.*}"; v="${v#*.}"; minor="${v%%.*}"; v="${v#*.}"; patch="${v%%[!0-9]*}"
  [ "$major" -gt 2 ] && return 0
  [ "$major" -lt 2 ] && return 1
  [ "$minor" -gt 20 ] && return 0
  [ "$minor" -lt 20 ] && return 1
  [ "${patch:-0}" -ge 2 ]
}
