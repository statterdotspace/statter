#!/usr/bin/env bash
# shellcheck disable=SC2034 # the modules share their globals (install-core.sh): shellcheck sees one file
# Source it, do not run it: install.sh loads it (see STATTER_INSTALL_LIBS in selfhosted-common.sh).
# The Advanced groups, shared by the install screens and configure.

# ---- Advanced groups: each opens with "Configure ...? [No]", so Enter skips it whole.
# configure runs the same groups: they open with the current state and "Change this? [No]", and
# every field offers the value already set (the variables are filled from .env first), so Enter
# keeps it. A value typed replaces it; "-" clears an optional one.

# tui_change_group <summary>: configure's opening question of a group. True for Yes.
tui_change_group() {
  tui_yes_no "$1
Change this?" n "Change these settings." "Keep them as they are."
}

tui_group_proxy() {
  local list req=required idx=0
  if [ "$TUI_CONFIGURE" = true ]; then
    tui_change_group "$(conf_summary proxy)" || return 0
    G_PROXY=true
    if [ "$BEHIND_PROXY" != true ]; then idx=1; fi
    tui_menu "Reverse proxy
Who terminates TLS for this instance?" "$idx" -- \
      "Your reverse proxy" "nginx, Cloudflare, AWS ALB, Traefik, ... holds the certificates and forwards plain HTTP to Statter." \
      "Statter itself" "No proxy of your own: Caddy faces the internet (automatic certificates with a domain)."
    if [ "$TUI_CHOICE" -eq 1 ]; then BEHIND_PROXY=false; return 0; fi
    # Coming from the direct mode: the quick-start ports, as a new install behind a proxy gets them.
    if [ "$CUR_BEHIND" != true ]; then HTTP_PORT=""; HTTPS_PORT=""; fi
  else
    tui_yes_no "Reverse proxy: are you hosting this instance behind a reverse proxy?
nginx, Cloudflare, AWS ALB, Traefik, Nginx Proxy Manager, ... in front of Statter, terminating TLS." n \
      "Your proxy holds the certificates and forwards plain HTTP to Statter." \
      "Statter faces the internet itself (automatic certificates with a domain)." || return 0
  fi
  BEHIND_PROXY=true
  if [ -z "$DOMAIN" ]; then
    while :; do
      tui_ask "Public domain of this instance" "the name your proxy serves, e.g. statter.example.com (status pages: status.<domain>)" \
        statter_valid_domain "Use a bare hostname: no scheme, port or path." - required
      DOMAIN="$(printf '%s' "$REPLY_VALUE" | tr '[:upper:]' '[:lower:]')"
      [ "$DOMAIN" != localhost ] && break
    done
  fi
  if [ "$PUBLIC_SCHEME" = http ]; then idx=1; else idx=0; fi
  tui_menu "Public scheme
What browsers use to reach your proxy." "$idx" -- \
    "https" "Your proxy terminates TLS (recommended)." \
    "http" "Plain HTTP end to end (a LAN without TLS)."
  if [ "$TUI_CHOICE" -eq 0 ]; then PUBLIC_SCHEME=https; else PUBLIC_SCHEME=http; fi
  tui_ask "HTTP port Statter listens on" "your proxy forwards to this port, 1024-65535 (Enter = ${HTTP_PORT:-${STATTER_QUICKSTART_HTTP_PORT:-7828}})" \
    statter_valid_port "Use a number from 1024 to 65535."
  HTTP_PORT="${REPLY_VALUE:-$HTTP_PORT}"
  tui_ask "Listen address" "127.0.0.1 when the proxy runs on this machine, so nobody reaches Statter around it (Enter = ${BIND_ADDRESS:-every interface}${BIND_ADDRESS:+; - = every interface})" \
    tui_valid_bind_address "Use an IPv4 address, like 127.0.0.1."
  BIND_ADDRESS="${REPLY_VALUE:-$BIND_ADDRESS}"
  if [ "$BIND_ADDRESS" = - ]; then BIND_ADDRESS=""; fi
  tui_ask "How many proxies are between clients and Statter?" "1 = just your proxy; 2 = e.g. Cloudflare in front of your nginx (Enter = ${PROXY_HOPS:-1})" \
    tui_valid_hops "Use a number from 1 to 9."
  PROXY_HOPS="${REPLY_VALUE:-$PROXY_HOPS}"
  if [ -n "$TRUSTED_PROXIES" ]; then req=""; fi
  while :; do
    tui_ask "Addresses of your proxy to trust" "IPs or CIDRs as Statter sees your proxy, comma-separated. A proxy on this machine arrives from a Docker network gateway: 172.16.0.0/12; one on another host from its address, e.g. 10.0.0.5. private_ranges = every private network. Only these may set X-Forwarded-For.${TRUSTED_PROXIES:+ (Enter = $(proxy_list "$TRUSTED_PROXIES"))}" \
      tui_valid_trusted_proxies "Use IPv4/IPv6 addresses or CIDRs, comma-separated." - $req
    list="${REPLY_VALUE:-$TRUSTED_PROXIES}"
    # A /0 kept as it was (configure) was confirmed when it was set.
    if proxies_trust_any "$list" && [ "$(proxy_list "$list")" != "$(proxy_list "$CUR_TRUSTED")" ]; then
      tui_yes_no "Trust every address?
WARNING: a /0 range lets ANY client forge X-Forwarded-For: it can pose as any IP and get around the rate limits on sign-in and one-time codes. Not recommended; name your proxy's addresses instead." n \
        "Trust every address anyway." "Enter the addresses again (recommended)." || continue
      ALLOW_ANY_PROXY=true
    fi
    break
  done
  TRUSTED_PROXIES="$(proxy_list "$list")"
  tui_proxy_hint
}

# What the proxy has to do; the examples (nginx, Traefik, Cloudflare Tunnel) are in the guide.
tui_proxy_hint() {
  local draw=true target
  target="${BIND_ADDRESS:-<this server>}:${HTTP_PORT:-${STATTER_QUICKSTART_HTTP_PORT:-7828}}"
  while :; do
    if [ "$draw" = true ]; then
      tui_add "$C_BOLD" "Set up your reverse proxy"
      tui_blank
      tui_add "" "For $DOMAIN and status.$DOMAIN, forward to http://$target"
      tui_add "" "and pass on: the original Host header, X-Forwarded-For,"
      tui_add "" "X-Forwarded-Proto, and WebSocket upgrades for /socket.io/."
      tui_add "" "Custom status page domains need the same, with your proxy's own certificates."
      tui_blank
      tui_add "$C_BLUE" "https://statter.space/docs/self-hosting/reverse-proxy"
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

tui_group_network() {
  local def_https
  if [ "$TUI_CONFIGURE" = true ]; then
    tui_change_group "$(conf_summary network)" || return 0
    G_NET=true
  else
    tui_yes_no "Network: change the ports?
Statter is served on http://localhost:${STATTER_QUICKSTART_HTTP_PORT:-7828}." n \
      "Pick the HTTP and HTTPS ports the proxy publishes." "Keep the default ports." || return 0
  fi
  tui_ask "HTTP port" "1024-65535 (Enter = ${HTTP_PORT:-7828})" statter_valid_port "Use a number from 1024 to 65535."
  HTTP_PORT="${REPLY_VALUE:-$HTTP_PORT}"
  def_https=$(( ${HTTP_PORT:-7828} + 1 ))
  if [ "$def_https" -gt 65535 ]; then def_https=$(( ${HTTP_PORT:-7828} - 1 )); fi
  while :; do
    tui_ask "HTTPS port" "1024-65535, not the HTTP port (Enter = ${HTTPS_PORT:-$def_https})" statter_valid_port "Use a number from 1024 to 65535."
    HTTPS_PORT="${REPLY_VALUE:-$HTTPS_PORT}"
    if [ -n "$HTTPS_PORT" ] && [ "$HTTPS_PORT" = "${HTTP_PORT:-7828}" ]; then HTTPS_PORT=""; continue; fi
    break
  done
}

tui_group_storage() {
  local style_def=n req=required keep=""
  if [ "$TUI_CONFIGURE" = true ]; then
    tui_change_group "$(conf_summary storage)" || return 0
    G_STORAGE=true
    if [ -n "$S3_BUCKET" ]; then
      tui_menu "Storage
What should change?" 0 -- \
        "Bucket settings" "Bucket, region, endpoint and keys." \
        "Turn uploads off" "Clears the bucket and its keys from .env; files already in the bucket stay there."
      if [ "$TUI_CHOICE" -eq 1 ]; then S3_BUCKET=""; return 0; fi
    fi
  else
    tui_yes_no "Storage: configure S3 file storage?
Avatars, logos and status page assets need an S3-compatible bucket. Without one, uploads are off; nothing else changes." n \
      "AWS S3, Cloudflare R2, Backblaze B2, MinIO, ..." "Uploads stay off (statter storage set enables them later)." || return 0
  fi
  tui_ask "Bucket name" "3-63 characters: a-z, 0-9, . and - (Enter = ${S3_BUCKET:-skip storage})" statter_valid_bucket \
    "3-63 characters: lowercase letters, digits, '.' and '-'."
  S3_BUCKET="${REPLY_VALUE:-$S3_BUCKET}"
  [ -n "$S3_BUCKET" ] || return 0
  tui_ask "Region" "e.g. eu-central-1; Cloudflare R2: auto (Enter = ${S3_REGION:-us-east-1})" statter_valid_s3_region "Letters, digits and '-' only."
  S3_REGION="${REPLY_VALUE:-$S3_REGION}"
  tui_ask "S3 endpoint URL" "only for a store that is not AWS S3, e.g. https://<account>.r2.cloudflarestorage.com (Enter = ${S3_ENDPOINT:-AWS S3}${S3_ENDPOINT:+; - = AWS S3})" \
    tui_valid_http_url_or_clear "Use an http(s) URL without spaces."
  S3_ENDPOINT="${REPLY_VALUE:-$S3_ENDPOINT}"
  if [ "$S3_ENDPOINT" = - ]; then S3_ENDPOINT=""; fi
  S3_ENDPOINT="${S3_ENDPOINT%/}"
  if [ -n "$S3_ENDPOINT" ]; then
    style_def=y
    tui_ask "Public endpoint" "the address browsers upload to, if it differs (Enter = ${S3_PUBLIC_ENDPOINT:-the endpoint}${S3_PUBLIC_ENDPOINT:+; - = the endpoint})" \
      tui_valid_http_url_or_clear "Use an http(s) URL without spaces."
    S3_PUBLIC_ENDPOINT="${REPLY_VALUE:-$S3_PUBLIC_ENDPOINT}"
    if [ "$S3_PUBLIC_ENDPOINT" = - ]; then S3_PUBLIC_ENDPOINT=""; fi
    S3_PUBLIC_ENDPOINT="${S3_PUBLIC_ENDPOINT%/}"
  else
    S3_PUBLIC_ENDPOINT=""
  fi
  case "$S3_PATH_STYLE" in true) style_def=y ;; false) style_def=n ;; esac
  if tui_yes_no "Path-style addressing?
<endpoint>/<bucket>/<file> instead of <bucket>.<endpoint>/<file>. MinIO needs it; AWS S3 does not." "$style_def" \
    "endpoint/bucket/file" "bucket.endpoint/file"; then S3_PATH_STYLE=true; else S3_PATH_STYLE=false; fi
  if [ -n "$S3_KEY_ID" ]; then req=""; fi
  tui_ask "Access key id" "of a key limited to this bucket${S3_KEY_ID:+ (Enter = $S3_KEY_ID)}" tui_valid_key_id "Letters, digits and ._/+=- only." - $req
  S3_KEY_ID="${REPLY_VALUE:-$S3_KEY_ID}"
  req=required
  # The current secret is never shown; Enter keeps it.
  if [ "$TUI_CONFIGURE" = true ] && [ -n "$S3_SECRET" ]; then req=""; keep="; Enter = keep the current one"; fi
  tui_ask "Secret access key" "hidden; it goes only into .env (mode 600)$keep" tui_valid_secret \
    "No spaces, quotes, \"\$\" or \"#\"." secret $req
  S3_SECRET="${REPLY_VALUE:-$S3_SECRET}"
}

tui_group_workers() {
  local idx=0 i r def=n items=() line
  if [ "$TUI_CONFIGURE" = true ]; then
    tui_change_group "$(conf_summary workers)" || return 0
    G_WORKERS=true
  else
    tui_yes_no "Workers: configure the bundled worker?
Region $STATTER_DEFAULT_REGION, 10 checks at a time, public targets only." n \
      "Region, concurrency and private network targets." "Keep these defaults." || return 0
  fi
  # The picker opens on the current region; an unknown value (an old `eu` in .env) opens the first.
  i=0
  for r in $(statter_region_ids); do
    [ "$r" = "${WORKER_REGION:-$STATTER_DEFAULT_REGION}" ] && idx=$i
    i=$((i + 1))
  done
  while IFS= read -r line; do items+=("${line%%|*}" "${line#*|}"); done <<EOF
$STATTER_REGIONS
EOF
  tui_menu "Region of the bundled worker
Checks run from here; monitors pick their regions from these names." "$idx" -- "${items[@]}"
  set -- $(statter_region_ids)
  shift "$TUI_CHOICE"
  WORKER_REGION="$1"
  tui_ask "Concurrency" "checks the worker runs at the same time, 1-200 (Enter = ${WORKER_CONCURRENCY:-10})" tui_valid_concurrency \
    "Use a number from 1 to 200."
  WORKER_CONCURRENCY="${REPLY_VALUE:-$WORKER_CONCURRENCY}"
  if [ "$ALLOW_PRIVATE" = true ]; then def=y; fi
  if tui_yes_no "Allow monitors to reach private networks?
WARNING: monitors could then reach your LAN, other containers and cloud metadata (169.254.169.254). Anyone who can create a monitor can probe that network (SSRF). Only for a trusted team." "$def" \
    "Allow private targets." "Public internet only (recommended)."; then ALLOW_PRIVATE=true; else ALLOW_PRIVATE=false; fi
}

# configure: bundled or external, for each of the two; an external URL already set is kept with
# Enter and never shown.
tui_configure_database() {
  local idx=0 req keep
  if [ -n "$DATABASE_URL" ]; then idx=1; fi
  tui_menu "PostgreSQL
Where Statter keeps its data." "$idx" -- \
    "Bundled" "Runs here in Docker, next to Statter (data in the postgres_data volume)." \
    "External" "A managed or existing server (RDS, Neon, Supabase, ...)."
  if [ "$TUI_CHOICE" -eq 0 ]; then
    DATABASE_URL=""
  else
    req=required; keep=""
    if [ -n "$CUR_DB" ]; then req=""; keep="  (Enter = keep the current URL)"; fi
    tui_ask "PostgreSQL URL" "postgres://user:password@host:5432/db$keep
TLS: add ?sslmode=verify-full. Not localhost: a server on this machine is host.docker.internal.
%-encode special characters of the password (@ is %40)." \
      tui_valid_database_url "That is not a usable PostgreSQL URL." url $req
    DATABASE_URL="${REPLY_VALUE:-$CUR_DB}"
  fi
  idx=0
  if [ -n "$REDIS_URL" ]; then idx=1; fi
  tui_menu "Redis
Caches, rate limits and short-lived state." "$idx" -- \
    "Bundled" "Runs here in Docker, next to Statter." \
    "External" "A managed or existing server (ElastiCache, Upstash, ...)."
  if [ "$TUI_CHOICE" -eq 0 ]; then
    REDIS_URL=""
  else
    req=required; keep=""
    if [ -n "$CUR_REDIS" ]; then req=""; keep="  (Enter = keep the current URL)"; fi
    tui_ask "Redis URL" "redis://:password@host:6379$keep
TLS: rediss://, the certificate is verified. Not localhost (host.docker.internal)." \
      tui_valid_redis_url "That is not a usable Redis URL." url $req
    REDIS_URL="${REPLY_VALUE:-$CUR_REDIS}"
  fi
}

tui_group_database() {
  if [ "$TUI_CONFIGURE" = true ]; then
    tui_change_group "$(conf_summary database)" || return 0
    G_DB=true
    tui_configure_database
    return 0
  fi
  tui_yes_no "Database & cache: use an external PostgreSQL or Redis?
By default both run here, in Docker, next to Statter." n \
    "A managed or existing server (RDS, Neon, Supabase, Upstash, ...)." "Use the bundled PostgreSQL and Redis." || return 0
  tui_ask "PostgreSQL URL" "postgres://user:password@host:5432/db  (Enter = bundled)
TLS: add ?sslmode=verify-full. Not localhost: a server on this machine is host.docker.internal.
%-encode special characters of the password (@ is %40)." \
    tui_valid_database_url "That is not a usable PostgreSQL URL." url
  DATABASE_URL="$REPLY_VALUE"
  tui_ask "Redis URL" "redis://:password@host:6379  (Enter = bundled)
TLS: rediss://, the certificate is verified. Not localhost (host.docker.internal)." \
    tui_valid_redis_url "That is not a usable Redis URL." url
  REDIS_URL="$REPLY_VALUE"
}
