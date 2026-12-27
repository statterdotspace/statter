#!/usr/bin/env bash
# shellcheck disable=SC2034 # the modules share their globals (install-core.sh): shellcheck sees one file
# Source it, do not run it: install.sh loads it (see STATTER_INSTALL_LIBS in selfhosted-common.sh).
# configure: the Advanced settings of an existing installation.

# ---- configure ----------------------------------------------------------------------------------
# The Advanced settings of an existing installation: the same groups as the install screens (or
# the same flags), the changes as "was -> new", then .env (backed up first, mode 600) and a restart
# of only the services that read the changed keys (cli_services_for_keys of lib/cli-config.sh, as
# `statter config set` does). Data is never moved; switching the database or Redis says so and asks.

# As `statter` looks for it: --dir, STATTER_HOME, this script's directory, then the default.
configure_find_dir() {
  if [ -z "$DIR" ] && [ "$LOCAL" != true ]; then
    if [ -n "${STATTER_HOME:-}" ]; then
      DIR="$STATTER_HOME"
    elif [ -n "$SCRIPT_DIR" ] && [ -f "$SCRIPT_DIR/.env" ] && [ -f "$SCRIPT_DIR/docker-compose.yml" ]; then
      DIR="$SCRIPT_DIR"
    fi
  fi
  # `statter` names a clone by its root; the .env of a clone is in infra/docker.
  if [ "$LOCAL" = true ] && [ -n "$DIR" ] && [ ! -f "$DIR/.env" ] && [ -f "$DIR/infra/docker/.env" ]; then DIR="$DIR/infra/docker"; fi
  set_paths
  [ -f "$ENV_FILE" ] || die "no installation found in $DIR (missing .env). Pass --dir <path>, or install first: install.sh install"
  [ -f "$COMPOSE_FILE" ] || die "no docker-compose file at $COMPOSE_FILE. Use --dir <path>."
}

conf_check_options() {
  local f
  for f in --domain --admin-email --version; do
    if tui_passed "$f"; then
      usage_error "$f is not a configure option: the domain changes with statter domain set <host>, the version with upgrade, administrators with statter admin"
    fi
  done
  if [ "$FORCE$NO_BOOTSTRAP$NO_BACKUP$RESET_DATA$INSTALL_DOCKER$BUILD_ONLY$REBUILD" != falsefalsefalsefalsefalsefalsefalse ]; then
    usage_error "configure takes the Advanced options only (see --help)"
  fi
  if tui_passed --behind-proxy && tui_passed --direct; then usage_error "--behind-proxy and --direct contradict each other"; fi
  if tui_passed --allow-private-targets && tui_passed --no-private-targets; then usage_error "--allow-private-targets and --no-private-targets contradict each other"; fi
  if [ "$BUNDLED_DB" = true ] && [ -n "$DATABASE_URL" ]; then usage_error "--bundled-database and STATTER_DATABASE_URL contradict each other"; fi
  if [ "$BUNDLED_REDIS" = true ] && [ -n "$REDIS_URL" ]; then usage_error "--bundled-redis and STATTER_REDIS_URL contradict each other"; fi
  if [ "$NO_STORAGE" = true ] && { [ -n "$S3_SECRET$S3_BUCKET$S3_REGION$S3_ENDPOINT$S3_PUBLIC_ENDPOINT$S3_PATH_STYLE$S3_KEY_ID" ]; }; then
    usage_error "--no-storage turns uploads off: it takes no --s3-* option"
  fi
  return 0
}

conf_read_current() {
  CUR_BEHIND=false
  if [ "$(env_get PROXY_MODE)" = behind ]; then CUR_BEHIND=true; fi
  CUR_SCHEME="$(env_get APP_SCHEME)"; CUR_SCHEME="${CUR_SCHEME:-http}"
  CUR_DOMAIN="$(env_get APP_DOMAIN)"; CUR_DOMAIN="${CUR_DOMAIN:-localhost}"
  CUR_TRUSTED="$(env_get TRUSTED_PROXIES)"
  CUR_HOPS="$(env_get TRUST_PROXY_HOPS)"
  case "$CUR_HOPS" in '' | *[!0-9]*) CUR_HOPS=1 ;; esac
  CUR_BIND="$(env_get BIND_ADDRESS)"
  CUR_HTTP="$(env_get HTTP_PORT)"; CUR_HTTP="${CUR_HTTP:-80}"
  CUR_HTTPS="$(env_get HTTPS_PORT)"; CUR_HTTPS="${CUR_HTTPS:-443}"
  CUR_BUCKET="$(env_get AWS_S3_BUCKET)"
  CUR_DB="$(env_get DATABASE_URL)"
  CUR_REDIS="$(env_get REDIS_URL)"
}

# Which groups the options and STATTER_* variables touch (before anything is filled in).
conf_touched() {
  local f
  for f in --behind-proxy --direct --trusted-proxies --proxy-hops --public-scheme --bind-address; do
    if tui_passed "$f"; then G_PROXY=true; fi
  done
  for f in --http-port --https-port; do
    if tui_passed "$f"; then G_NET=true; fi
  done
  for f in --s3-bucket --s3-region --s3-endpoint --s3-public-endpoint --s3-path-style --s3-access-key-id --no-storage; do
    if tui_passed "$f"; then G_STORAGE=true; fi
  done
  if [ -n "$S3_SECRET" ]; then G_STORAGE=true; fi
  for f in --worker-region --worker-concurrency --allow-private-targets --no-private-targets; do
    if tui_passed "$f"; then G_WORKERS=true; fi
  done
  if [ -n "$DATABASE_URL$REDIS_URL" ] || [ "$BUNDLED_DB" = true ] || [ "$BUNDLED_REDIS" = true ]; then G_DB=true; fi
  return 0
}

# The current values become the defaults of what was not given.
conf_fill_proxy() {
  if tui_passed --direct; then BEHIND_PROXY=false
  elif ! tui_passed --behind-proxy; then BEHIND_PROXY="$CUR_BEHIND"; fi
  DOMAIN=""
  if [ "$CUR_DOMAIN" != localhost ]; then DOMAIN="$CUR_DOMAIN"; fi
  tui_passed --bind-address || BIND_ADDRESS="$CUR_BIND"
  # Leaving the proxy (--direct) takes none of its settings along.
  [ "$BEHIND_PROXY" = true ] || [ "$TUI_CONFIGURE" = true ] || return 0
  tui_passed --trusted-proxies || TRUSTED_PROXIES="$CUR_TRUSTED"
  if [ "$CUR_BEHIND" = true ]; then
    tui_passed --proxy-hops || PROXY_HOPS="$((CUR_HOPS > 1 ? CUR_HOPS - 1 : 1))"
    tui_passed --public-scheme || PUBLIC_SCHEME="$CUR_SCHEME"
  fi
  # A /0 already in .env was confirmed when it was set.
  if ! tui_passed --trusted-proxies && proxies_trust_any "$CUR_TRUSTED"; then ALLOW_ANY_PROXY=true; fi
  return 0
}

conf_fill_ports() {
  tui_passed --http-port || HTTP_PORT="$CUR_HTTP"
  tui_passed --https-port || HTTPS_PORT="$CUR_HTTPS"
  return 0
}

conf_fill_storage() {
  local ep
  if [ "$NO_STORAGE" = true ]; then S3_BUCKET=""; return 0; fi
  tui_passed --s3-bucket || S3_BUCKET="$CUR_BUCKET"
  [ -n "$S3_BUCKET" ] || return 0
  ep="$(env_get AWS_ENDPOINT)"
  tui_passed --s3-region || S3_REGION="$(env_get AWS_REGION)"
  tui_passed --s3-endpoint || S3_ENDPOINT="$ep"
  # A public endpoint equal to the endpoint follows it when the endpoint changes.
  if ! tui_passed --s3-public-endpoint; then
    S3_PUBLIC_ENDPOINT="$(env_get AWS_PUBLIC_ENDPOINT)"
    if [ "$S3_PUBLIC_ENDPOINT" = "$ep" ]; then S3_PUBLIC_ENDPOINT=""; fi
  fi
  tui_passed --s3-path-style || S3_PATH_STYLE="$(env_get AWS_FORCE_PATH_STYLE)"
  tui_passed --s3-access-key-id || S3_KEY_ID="$(env_get AWS_ACCESS_KEY_ID)"
  if [ -z "$S3_SECRET" ]; then S3_SECRET="$(env_get AWS_SECRET_ACCESS_KEY)"; fi
  return 0
}

conf_fill_workers() {
  tui_passed --worker-region || WORKER_REGION="$(env_get WORKER_REGION)"
  tui_passed --worker-concurrency || WORKER_CONCURRENCY="$(env_get WORKER_CONCURRENCY)"
  if tui_passed --no-private-targets; then
    ALLOW_PRIVATE=false
  elif ! tui_passed --allow-private-targets; then
    if [ "$(env_get WORKER_ALLOW_PRIVATE_TARGETS)" = true ]; then ALLOW_PRIVATE=true; else ALLOW_PRIVATE=false; fi
  fi
  return 0
}

conf_fill_db() {
  if [ "$BUNDLED_DB" = true ]; then DATABASE_URL=""; elif [ -z "$DATABASE_URL" ]; then DATABASE_URL="$CUR_DB"; fi
  if [ "$BUNDLED_REDIS" = true ]; then REDIS_URL=""; elif [ -z "$REDIS_URL" ]; then REDIS_URL="$CUR_REDIS"; fi
  return 0
}

# conf_summary <group>: one line on what is set now; no password.
conf_summary() {
  local a b c
  case "$1" in
    proxy)
      if [ "$CUR_BEHIND" = true ]; then
        printf 'Reverse proxy: behind yours (%s://%s), trusted %s, hops %s, Caddy on %s:%s' "$CUR_SCHEME" "$CUR_DOMAIN" \
          "$(proxy_list "${CUR_TRUSTED:-none}")" "$((CUR_HOPS > 1 ? CUR_HOPS - 1 : 1))" "${CUR_BIND:-*}" "$CUR_HTTP"
      else
        printf 'Reverse proxy: none, Statter faces the internet%s' "${CUR_BIND:+ (published on $CUR_BIND)}"
      fi
      ;;
    network) printf 'Network: %s, HTTP port %s, HTTPS port %s' "$(app_url)" "$CUR_HTTP" "$CUR_HTTPS" ;;
    storage)
      if [ -n "$CUR_BUCKET" ]; then
        a="$(env_get AWS_REGION)"; b="$(env_get AWS_ENDPOINT)"
        printf 'Storage: bucket %s (%s)%s' "$CUR_BUCKET" "${a:-us-east-1}" "${b:+, endpoint $b}"
      else
        printf 'Storage: off (no bucket, uploads disabled)'
      fi
      ;;
    workers)
      a="$(env_get WORKER_REGION)"; b="$(env_get WORKER_CONCURRENCY)"; c="public targets only"
      if [ "$(env_get WORKER_ALLOW_PRIVATE_TARGETS)" = true ]; then c="private targets allowed"; fi
      printf 'Workers: region %s, %s checks at a time, %s' "${a:-$STATTER_DEFAULT_REGION}" "${b:-10}" "$c"
      ;;
    database)
      printf 'Database & cache: PostgreSQL %s, Redis %s' "$(service_mode "$CUR_DB" "postgres postgresql")" "$(service_mode "$CUR_REDIS" "redis rediss")"
      ;;
  esac
}

# The first screen: what is set now, group by group.
tui_configure_welcome() {
  local draw=true g line
  while :; do
    if [ "$draw" = true ]; then
      tui_add "${C_BOLD}${C_BLUE}" "Change the settings of Statter"
      tui_blank
      tui_add "$C_DIM" "$(tui_tilde "$ENV_FILE")"
      tui_blank
      for g in proxy network storage workers database; do
        while IFS= read -r line; do tui_put "$TUI_W" 0 "$line"; done <<EOF
$(conf_summary "$g" | fold -s -w $((TUI_W - 2)) | sed 's/ *$//; 2,$s/^/  /')
EOF
      done
      tui_blank
      tui_add "" "Each group shows what is set and asks whether to change it; Enter keeps it."
      tui_add "" "Nothing is written before you confirm the changes."
      tui_add "$C_DIM" "The domain: statter domain set <host>. The version: statter upgrade."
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

conf_screens() {
  tui_begin
  tui_configure_welcome
  tui_group_proxy
  # As in Advanced: behind a proxy the port was asked there; a domain keeps 80/443 for certificates.
  if [ "$BEHIND_PROXY" != true ] && [ -z "$DOMAIN" ]; then tui_group_network; fi
  tui_group_storage
  tui_group_workers
  tui_group_database
  TUI_DONE=true
}

# conf_want <key> <value> [what an unset key means]: queue a change unless .env has it already.
conf_want() {
  local cur i=0
  cur="$(env_get "$1")"
  cur="${cur:-${3:-}}"
  while [ "$i" -lt "${#CH_KEYS[@]}" ]; do
    if [ "${CH_KEYS[$i]}" = "$1" ]; then CH_NEW[$i]="$2"; return 0; fi
    i=$((i + 1))
  done
  if [ "$cur" = "$2" ]; then return 0; fi
  CH_KEYS[$i]="$1"
  CH_OLD[$i]="$(env_get "$1")"
  CH_NEW[$i]="$2"
}

# conf_changed <key>: true when it changes; its values in CH_O / CH_N.
CH_O=""; CH_N=""
conf_changed() {
  local i=0
  while [ "$i" -lt "${#CH_KEYS[@]}" ]; do
    if [ "${CH_KEYS[$i]}" = "$1" ]; then CH_O="${CH_OLD[$i]}"; CH_N="${CH_NEW[$i]}"; return 0; fi
    i=$((i + 1))
  done
  return 1
}

# conf_value <key>: the value after the change.
conf_value() { if conf_changed "$1"; then printf '%s' "$CH_N"; else env_get "$1"; fi; }

conf_new_url() {
  local scheme domain port
  scheme="$(conf_value APP_SCHEME)"; domain="$(conf_value APP_DOMAIN)"; port="$(conf_value PUBLIC_PORT)"
  printf '%s://%s%s' "${scheme:-http}" "${domain:-localhost}" "${port:+:$port}"
}

# The keys the edited groups set, compared with .env.
conf_targets() {
  CH_KEYS=(); CH_OLD=(); CH_NEW=()
  if [ "$G_PROXY" = true ] || [ "$G_NET" = true ]; then conf_targets_network; fi
  if [ "$G_STORAGE" = true ]; then conf_targets_storage; fi
  if [ "$G_WORKERS" = true ]; then
    conf_want WORKER_REGION "${WORKER_REGION:-$STATTER_DEFAULT_REGION}" "$STATTER_DEFAULT_REGION"
    conf_want WORKER_CONCURRENCY "${WORKER_CONCURRENCY:-10}" 10
    conf_want WORKER_ALLOW_PRIVATE_TARGETS "$ALLOW_PRIVATE" false
  fi
  if [ "$G_DB" = true ]; then conf_targets_database; fi
  conf_compact
}

# The proxy mode, domain and ports.
conf_targets_network() {
  if [ "$BEHIND_PROXY" = true ]; then
    statter_ports_for "" "$HTTP_PORT" "$HTTPS_PORT"
    conf_want PROXY_MODE behind direct
    conf_want APP_SCHEME "${PUBLIC_SCHEME:-https}" http
    if [ "$DOMAIN" != "$CUR_DOMAIN" ]; then conf_want APP_DOMAIN "$DOMAIN"; conf_want STATUS_DOMAIN "status.$DOMAIN"; fi
    conf_want HTTP_PORT "$STATTER_HTTP_PORT" 80
    conf_want HTTPS_PORT "$STATTER_HTTPS_PORT" 443
    conf_want PUBLIC_PORT ""
    conf_want TRUSTED_PROXIES "$(proxy_list "$TRUSTED_PROXIES")"
    conf_want TRUST_PROXY_HOPS "$((${PROXY_HOPS:-1} + 1))" 1
    conf_want BIND_ADDRESS "$BIND_ADDRESS"
  elif [ "$CUR_BEHIND" = true ]; then
    # Leaving your proxy: Caddy faces the internet again (certificates over 80/443 for a domain).
    statter_ports_for "$DOMAIN" "$CUR_HTTP" "$CUR_HTTPS"
    conf_want PROXY_MODE direct direct
    if [ -n "$DOMAIN" ]; then conf_want APP_SCHEME https http; else conf_want APP_SCHEME http http; fi
    conf_want HTTP_PORT "$STATTER_HTTP_PORT" 80
    conf_want HTTPS_PORT "$STATTER_HTTPS_PORT" 443
    conf_want PUBLIC_PORT "$STATTER_PUBLIC_PORT"
    conf_want TRUSTED_PROXIES ""
    conf_want TRUST_PROXY_HOPS 1 1
    conf_want BIND_ADDRESS ""
  else
    if [ "$G_NET" = true ] && [ -z "$DOMAIN" ]; then
      statter_ports_for "" "$HTTP_PORT" "$HTTPS_PORT"
      conf_want HTTP_PORT "$STATTER_HTTP_PORT" 80
      conf_want HTTPS_PORT "$STATTER_HTTPS_PORT" 443
      conf_want PUBLIC_PORT "$STATTER_PUBLIC_PORT"
    fi
    if tui_passed --bind-address; then conf_want BIND_ADDRESS "$BIND_ADDRESS"; fi
  fi
}

conf_targets_storage() {
  local public style
  if [ -z "$S3_BUCKET" ]; then
    conf_want AWS_S3_BUCKET ""
    conf_want AWS_PUBLIC_FILE_BASE_URL ""
    conf_want AWS_ACCESS_KEY_ID ""
    conf_want AWS_SECRET_ACCESS_KEY ""
  else
    S3_ENDPOINT="${S3_ENDPOINT%/}"
    public="${S3_PUBLIC_ENDPOINT%/}"
    # No public endpoint of its own: the endpoint, unless .env never had one.
    if [ -z "$public" ] && { [ -n "$(env_get AWS_PUBLIC_ENDPOINT)" ] || [ "$S3_ENDPOINT" != "$(env_get AWS_ENDPOINT)" ]; }; then public="$S3_ENDPOINT"; fi
    style="$S3_PATH_STYLE"
    if [ -z "$style" ]; then if [ -n "$S3_ENDPOINT" ]; then style=true; else style=false; fi; fi
    conf_want AWS_S3_BUCKET "$S3_BUCKET"
    conf_want AWS_REGION "${S3_REGION:-us-east-1}" us-east-1
    conf_want AWS_ENDPOINT "$S3_ENDPOINT"
    conf_want AWS_PUBLIC_ENDPOINT "$public"
    conf_want AWS_FORCE_PATH_STYLE "$style" false
    conf_want AWS_ACCESS_KEY_ID "$S3_KEY_ID"
    conf_want AWS_SECRET_ACCESS_KEY "$S3_SECRET"
  fi
}

# DATABASE_URL / REDIS_URL, and the profiles and passwords of the bundled services.
conf_targets_database() {
  local profiles=""
  conf_want DATABASE_URL "$DATABASE_URL"
  conf_want REDIS_URL "$REDIS_URL"
  # COMPOSE_PROFILES decides whether the bundled database and redis run.
  if [ -z "$DATABASE_URL" ]; then profiles="bundled-db"; fi
  if [ -z "$REDIS_URL" ]; then profiles="${profiles:+$profiles,}bundled-redis"; fi
  conf_want COMPOSE_PROFILES "$profiles"
  # An install with an external service wrote no password for the bundled one.
  if [ -z "$DATABASE_URL" ] && [ -z "$(env_get POSTGRES_PASSWORD)" ]; then
    conf_want POSTGRES_PASSWORD "$(statter_hex 24)"
    conf_want POSTGRES_USER statter statter
    conf_want POSTGRES_DB statter statter
  fi
  if [ -z "$REDIS_URL" ] && [ -z "$(env_get REDIS_PASSWORD)" ]; then conf_want REDIS_PASSWORD "$(statter_hex 24)"; fi
}

# A key set back to its old value by a later group is no change.
conf_compact() {
  local i=0 k=() o=() n=()
  while [ "$i" -lt "${#CH_KEYS[@]}" ]; do
    if [ "${CH_NEW[$i]}" != "${CH_OLD[$i]}" ]; then
      k[${#k[@]}]="${CH_KEYS[$i]}"; o[${#o[@]}]="${CH_OLD[$i]}"; n[${#n[@]}]="${CH_NEW[$i]}"
    fi
    i=$((i + 1))
  done
  CH_KEYS=(); CH_OLD=(); CH_NEW=()
  i=0
  while [ "$i" -lt "${#k[@]}" ]; do
    CH_KEYS[$i]="${k[$i]}"; CH_OLD[$i]="${o[$i]}"; CH_NEW[$i]="${n[$i]}"
    i=$((i + 1))
  done
}

# conf_show <key> <value> <old|new>: what the table shows. A secret never: dots, or for a
# connection URL where it points (service_mode drops the user and password).
conf_show() {
  local dots="***"
  if tui_utf8; then dots="•••"; fi
  case "$1" in
    DATABASE_URL | REDIS_URL)
      if [ "$1" = DATABASE_URL ]; then service_mode "$2" "postgres postgresql"; else service_mode "$2" "redis rediss"; fi
      if [ "$3" = new ] && [ -n "$2" ]; then printf ' %s (changed)' "$dots"; fi
      ;;
    AWS_SECRET_ACCESS_KEY | POSTGRES_PASSWORD | REDIS_PASSWORD)
      if [ -z "$2" ]; then
        if [ "$3" = new ]; then printf '(removed)'; else printf '(empty)'; fi
      elif [ "$3" = new ]; then
        printf '%s (changed)' "$dots"
      else
        printf '%s' "$dots"
      fi
      ;;
    *) if [ -n "$2" ]; then printf '%s' "$2"; else printf '(empty)'; fi ;;
  esac
}

# Warnings that go with the changes (one per line).
conf_notes() {
  if conf_changed WORKER_ALLOW_PRIVATE_TARGETS && [ "$CH_N" = true ]; then
    say "monitors may reach private networks (WORKER_ALLOW_PRIVATE_TARGETS=true): whoever can create a monitor can probe your LAN, other containers and cloud metadata (SSRF)"
  fi
  if conf_changed TRUSTED_PROXIES; then
    if proxies_trust_any "$CH_N"; then
      say "TRUSTED_PROXIES trusts every address (/0): any client can forge X-Forwarded-For and get around the rate limits"
    elif proxy_entries "$CH_N" | grep -qx private_ranges; then
      say "TRUSTED_PROXIES includes private_ranges: every host of your private networks can set X-Forwarded-For"
    fi
  fi
  if conf_changed COMPOSE_PROFILES; then say "COMPOSE_PROFILES follows the database / redis choice: '${CH_N}' (bundled-db / bundled-redis = the services that run here)"; fi
  return 0
}

conf_print_changes() {
  local i=0
  say "Changes to $ENV_FILE:"
  while [ "$i" -lt "${#CH_KEYS[@]}" ]; do
    printf '  %-28s %s -> %s\n' "${CH_KEYS[$i]}" "$(conf_show "${CH_KEYS[$i]}" "${CH_OLD[$i]}" old)" "$(conf_show "${CH_KEYS[$i]}" "${CH_NEW[$i]}" new)"
    i=$((i + 1))
  done
  say "Services restarted: $CFG_SVCS"
}

# Above the "Apply these changes?" question (TUI_MENU_PRE).
tui_changes_block() {
  local i=0 kw=0 ow=0 nw w arrow="->" o n line key a nl=$'\n'
  if tui_utf8; then arrow="→"; fi
  w="$TUI_W"
  while [ "$i" -lt "${#CH_KEYS[@]}" ]; do
    if [ "${#CH_KEYS[$i]}" -gt "$kw" ]; then kw="${#CH_KEYS[$i]}"; fi
    o="$(conf_show "${CH_KEYS[$i]}" "${CH_OLD[$i]}" old)"
    if [ "${#o}" -gt "$ow" ]; then ow="${#o}"; fi
    i=$((i + 1))
  done
  if [ "$kw" -gt 24 ]; then kw=24; fi
  # The old values get what they need (at most half); the new ones the rest. Longer ones wrap.
  if [ "$ow" -gt $(( (w - kw - 5) / 2 )) ]; then ow=$(( (w - kw - 5) / 2 )); fi
  nw=$(( w - kw - 2 - ow - ${#arrow} - 2 ))
  tui_add "$C_BOLD" "Review the changes"
  tui_blank
  i=0
  while [ "$i" -lt "${#CH_KEYS[@]}" ]; do
    o="$(conf_show "${CH_KEYS[$i]}" "${CH_OLD[$i]}" old | fold -w "$ow")"
    n="$(conf_show "${CH_KEYS[$i]}" "${CH_NEW[$i]}" new | fold -s -w "$nw" | sed 's/ *$//')"
    key="$(tui_padr "$kw" "$(tui_fit "$kw" "${CH_KEYS[$i]}")")"
    a="$arrow"
    while [ -n "$o$n" ]; do
      tui_put "$w" 0 "${key}  ${C_DIM}$(tui_padr "$ow" "${o%%"$nl"*}")${C_OFF} $(tui_padr "${#arrow}" "$a") ${n%%"$nl"*}"
      key="$(tui_padr "$kw" "")"; a=""
      case "$o" in *"$nl"*) o="${o#*"$nl"}" ;; *) o="" ;; esac
      case "$n" in *"$nl"*) n="${n#*"$nl"}" ;; *) n="" ;; esac
    done
    i=$((i + 1))
  done
  tui_blank
  tui_put "$w" 0 "${C_DIM}Restarts: ${CFG_SVCS}"
  tui_put "$w" 0 "${C_DIM}The current .env is kept as .env.bak.<date> next to it."
  while IFS= read -r line; do
    [ -n "$line" ] || continue
    tui_note_w "$w" "$C_YELLOW" "! $line"
  done <<EOF
$(conf_notes)
EOF
  tui_blank
}

conf_stop() { tui_leave; die "stopped: nothing was changed"; }

# conf_ask <title> <text> <yes> <no>: a risky change, explained, No by default. Without a terminal
# only --yes confirms it.
conf_ask() {
  if [ "$DRY_RUN" = true ]; then warn "$1 $2"; return 0; fi
  if [ "$TUI_DONE" = true ]; then
    if tui_yes_no "$1
WARNING: $2" n "$3" "$4"; then return 0; fi
    conf_stop
  fi
  warn "$1 $2"
  if [ "$ASSUME_YES" = true ]; then return 0; fi
  if [ "$TTY_OK" != true ]; then die "stopped: nothing was changed. Re-run with --yes to confirm: $1"; fi
  if ask_yes_no "$1 [y/N]" n; then return 0; fi
  conf_stop
}

conf_dangers() {
  local o n p
  if conf_changed DATABASE_URL; then
    o="$CH_O"; n="$CH_N"
    if [ -z "$o" ]; then
      conf_ask "Move to an external PostgreSQL?" "The data is NOT copied. The api starts on the external database as it is (an empty one gets fresh tables); monitors, users and history stay in the bundled postgres_data volume. Copy them first: pg_dump the bundled database, pg_restore into the new one. COMPOSE_PROFILES drops bundled-db: the bundled database is no longer started (its volume stays)." \
        "Switch (the data is copied, or an empty start is fine)." "Keep the bundled database; write nothing."
    elif [ -z "$n" ]; then
      conf_ask "Move back to the bundled PostgreSQL?" "The data is NOT copied. The api starts on the bundled postgres_data volume: empty, or what an earlier bundled database left there. Copy the data first: pg_dump the external database, pg_restore into the bundled one. COMPOSE_PROFILES gets bundled-db." \
        "Switch (the data is copied, or an empty start is fine)." "Keep the external database; write nothing."
    else
      conf_ask "Use another external PostgreSQL?" "The data is NOT copied from the current database: pg_dump / pg_restore it first, or the api starts on what the new one holds." \
        "Switch." "Keep the current database; write nothing."
    fi
  fi
  if conf_changed REDIS_URL; then
    conf_ask "Change where Redis runs?" "Nothing in Redis is copied (caches, rate limits, short-lived state): it starts empty. COMPOSE_PROFILES follows (bundled-redis only for the bundled one)." \
      "Switch." "Keep the current Redis; write nothing."
  fi
  if conf_changed PROXY_MODE && [ "$CH_N" = direct ]; then
    conf_ask "Stop using your reverse proxy?" "Caddy faces the internet itself again: with a domain it needs ports 80 and 443 for certificates (your proxy must give them up), DNS must point at this server, and X-Forwarded-* from your proxy is no longer trusted." \
      "Caddy faces the internet." "Keep your proxy; write nothing."
  fi
  if conf_changed APP_DOMAIN || conf_changed APP_SCHEME || conf_changed STATUS_DOMAIN; then
    conf_ask "Change the public address to $(conf_new_url)?" "DNS must point $(conf_value APP_DOMAIN) and $(conf_value STATUS_DOMAIN) at this server (or your proxy); certificates need ports 80/443. Sign-in cookies, OAuth callbacks and links in emails follow the public URL. Check DNS: statter domain set $(conf_value APP_DOMAIN) --check-dns" \
      "Change the address." "Keep the current address; write nothing."
  fi
  if conf_changed HTTP_PORT || conf_changed HTTPS_PORT || conf_changed PUBLIC_PORT; then
    p="$(conf_value PUBLIC_PORT)"
    conf_ask "Change the ports to HTTP $(conf_value HTTP_PORT), HTTPS $(conf_value HTTPS_PORT), public URL port ${p:-none}?" "Update your reverse proxy and firewall. FRONTEND_URL, sign-in cookies and OAuth callbacks follow the public URL, which becomes $(conf_new_url)." \
      "Change the ports." "Keep the current ports; write nothing."
  fi
  return 0
}

conf_confirm_write() {
  if [ "$TUI_DONE" = true ]; then
    TUI_MENU_PRE=tui_changes_block
    if tui_yes_no "Apply these changes?" n "Write .env (the old one is kept as a backup) and restart: $CFG_SVCS." "Change nothing."; then
      TUI_MENU_PRE=""
      return 0
    fi
    TUI_MENU_PRE=""
    conf_stop
  fi
  [ "$ASSUME_YES" != true ] || return 0
  if [ "$TTY_OK" != true ]; then die "stopped: nothing was changed. Re-run with --yes to apply these changes"; fi
  ask_yes_no "Apply these changes? [y/N]" n || conf_stop
}

conf_write() {
  local i=0
  cli_backup_env || die "could not back up $ENV_FILE"
  while [ "$i" -lt "${#CH_KEYS[@]}" ]; do
    if ! statter_env_set "$ENV_FILE" "${CH_KEYS[$i]}" "${CH_NEW[$i]}"; then
      cli_restore_env || true
      die "could not update $ENV_FILE (restored from $CLI_BACKUP)"
    fi
    i=$((i + 1))
  done
  chmod 600 "$ENV_FILE"
}

conf_rollback_hint() {
  printf '.env was changed and is NOT rolled back; the previous one is %s. To go back: cp -p %s %s && %s up -d --no-build %s' \
    "$CLI_BACKUP" "$CLI_BACKUP" "$ENV_FILE" "$(dc_hint)" "$CFG_SVCS"
}

conf_not_healthy() {
  local svc=""
  if docker_enabled; then svc="$(failed_service)"; fi
  if [ -n "$svc" ]; then up_failed "$(conf_rollback_hint)"; fi
  die "not every service became healthy within ${WAIT_TIMEOUT}s. $(conf_rollback_hint)"
}

conf_apply_plain() {
  conf_write
  say "Updated $ENV_FILE (backup: $CLI_BACKUP)."
  if conf_changed DATABASE_URL || conf_changed REDIS_URL; then check_external_services; fi
  say "Restarting: $CFG_SVCS"
  # shellcheck disable=SC2086
  dc up -d --no-build $CFG_SVCS || up_failed "$(conf_rollback_hint)"
  wait_ready || conf_not_healthy
}

# The install screen, titled for configure: write, restart, wait; a failure shows the culprit's log.
conf_apply_screens() {
  local draw=true
  tui_capture_begin
  TUI_TITLE="Applying the new settings"
  TUI_DIRTY=true
  TUI_STEP="Writing .env"
  conf_write
  say "Updated $ENV_FILE (backup: $CLI_BACKUP)."
  tui_step_done "Settings written to .env (backup kept)" ""
  if conf_changed DATABASE_URL || conf_changed REDIS_URL; then tui_external_check; fi
  # shellcheck disable=SC2086
  tui_job "Restarting $CFG_SVCS" "Restarted $CFG_SVCS" up dc up -d --no-build $CFG_SVCS || up_failed "$(conf_rollback_hint)"
  if ! tui_wait_ready; then TUI_STEP="Waiting for the services"; conf_not_healthy; fi
  tui_capture_end
  tui_block_reset
  tui_block_add ""
  tui_block_add "${C_BOLD}${C_GREEN}The new settings are applied.${C_OFF}"
  tui_block_add "${C_DIM}Previous .env: $(tui_tilde "$CLI_BACKUP")${C_OFF}"
  tui_block_add ""
  tui_block_add "${C_DIM}Hit Enter or Return.${C_OFF}"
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

conf_done_text() {
  say
  say "Applied ${#CH_KEYS[@]} change(s); the previous .env is $CLI_BACKUP."
  # After the screens the table goes into the scrollback; a plain run printed it already.
  if [ "$TUI_DONE" = true ]; then conf_print_changes; fi
  if [ "$(env_get PROXY_MODE)" = behind ]; then
    say "Your proxy: forward $(env_get APP_DOMAIN) and $(env_get STATUS_DOMAIN) to port $(env_get HTTP_PORT) here (plain HTTP), with Host, X-Forwarded-For/-Proto and WebSocket upgrades."
  fi
  if conf_changed COMPOSE_PROFILES; then
    case ",$CH_O," in *,bundled-db,*) case ",$CH_N," in *,bundled-db,*) ;; *) say "The bundled database is no longer used; its data stays in its volume. Stop its container when you are sure: $(dc_hint) stop database" ;; esac ;; esac
    case ",$CH_O," in *,bundled-redis,*) case ",$CH_N," in *,bundled-redis,*) ;; *) say "The bundled redis is no longer used. Stop its container: $(dc_hint) stop redis" ;; esac ;; esac
  fi
  if conf_changed APP_DOMAIN || conf_changed APP_SCHEME; then say "Check DNS for the address: statter domain set $(env_get APP_DOMAIN) --check-dns"; fi
  say "Dashboard: $(app_url)"
}

cmd_configure() {
  local line
  conf_check_options
  configure_find_dir
  tty_open || true
  conf_read_current
  conf_touched
  if [ "$G_PROXY$G_NET$G_STORAGE$G_WORKERS$G_DB" = falsefalsefalsefalsefalse ]; then
    conf_tui_ok || usage_error "nothing to change: run configure on a terminal, or give the settings to change as options (install.sh --help)"
    TUI_CONFIGURE=true
    conf_fill_proxy; conf_fill_ports; conf_fill_storage; conf_fill_workers; conf_fill_db
    conf_screens
  else
    if [ "$G_PROXY" = true ] || [ "$G_NET" = true ]; then
      conf_fill_proxy
      if [ "$G_NET" = true ] || { [ "$BEHIND_PROXY" = true ] && [ "$CUR_BEHIND" = true ]; }; then conf_fill_ports; fi
      # Coming to your proxy from the direct mode: the quick-start ports, as an install gets them.
      if [ "$BEHIND_PROXY" = true ] && [ "$CUR_BEHIND" != true ]; then
        tui_passed --http-port || HTTP_PORT=""
        tui_passed --https-port || HTTPS_PORT=""
      fi
      if [ "$BEHIND_PROXY" = true ] && [ -z "$DOMAIN" ]; then
        usage_error "a reverse proxy needs the public domain it serves: set it first with statter domain set <host>"
      fi
      if [ "$G_NET" = true ] && [ "$BEHIND_PROXY" != true ] && [ -n "$DOMAIN" ]; then
        usage_error "with the domain $DOMAIN, Caddy needs ports 80 and 443 for certificates: --http-port / --https-port apply without a domain, or behind your own proxy (--behind-proxy)"
      fi
    fi
    if [ "$G_STORAGE" = true ]; then conf_fill_storage; fi
    if [ "$G_WORKERS" = true ]; then conf_fill_workers; fi
    if [ "$G_DB" = true ]; then conf_fill_db; fi
    check_advanced_inputs
  fi

  conf_targets
  if [ "${#CH_KEYS[@]}" -eq 0 ]; then
    tui_leave
    say "Nothing to change: the settings already have these values."
    return 0
  fi
  CFG_SVCS="$(cli_services_for_keys "${CH_KEYS[@]}")"

  if [ "$TUI_DONE" = true ] && [ "$DRY_RUN" != true ]; then
    conf_dangers
    conf_confirm_write
    conf_apply_screens
  else
    tui_leave
    conf_print_changes
    while IFS= read -r line; do
      if [ -n "$line" ]; then warn "$line"; fi
    done <<EOF
$(conf_notes)
EOF
    if [ "$G_DB" = true ]; then external_warnings; fi
    if [ "$DRY_RUN" = true ]; then
      conf_dangers
      plan "nothing was written. A real run backs up .env as .env.bak.<date>, writes it and runs: docker compose up -d --no-build $CFG_SVCS"
      return 0
    fi
    conf_dangers
    conf_confirm_write
    conf_apply_plain
  fi
  conf_done_text
}

conf_tui_ok() {
  [ "$TTY_OK" = true ] || return 1
  case "${TERM:-dumb}" in dumb | "") return 1 ;; esac
  if [ -z "${STATTER_TTY:-}" ] && [ ! -t 2 ]; then return 1; fi
  return 0
}
