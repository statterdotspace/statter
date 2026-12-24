#!/usr/bin/env bash
# shellcheck disable=SC2034 # the modules share their globals (install-core.sh): shellcheck sees one file
# Source it, do not run it: install.sh loads it (see STATTER_INSTALL_LIBS in selfhosted-common.sh).
# Command-line options, and the rules every answer (flag, environment or screen) must pass.

check_port_flag() {
  [ -n "$HTTP_PORT$HTTPS_PORT" ] || return 0
  # Behind your own proxy Caddy issues no certificates, so 80 and 443 stay with that proxy.
  [ "$BEHIND_PROXY" != true ] || return 0
  case "$DOMAIN" in
    "" | localhost | LOCALHOST) ;;
    *) usage_error "--http-port / --https-port cannot be combined with --domain: certificates are issued over ports 80 and 443, which must stay free for Statter" ;;
  esac
}

parse_args() {
  case "${1:-}" in
    install | upgrade | status | configure | forget-admin-password) CMD="$1"; shift ;;
  esac
  while [ $# -gt 0 ]; do
    case "$1" in
      --dir | --domain | --http-port | --https-port | --admin-email | --version | --worker-region | \
        --worker-concurrency | --s3-bucket | --s3-region | --s3-endpoint | --s3-public-endpoint | \
        --s3-path-style | --s3-access-key-id | --trusted-proxies | --proxy-hops | --public-scheme | \
        --bind-address)
        [ $# -ge 2 ] || usage_error "$1 needs a value"
        case "$1" in
          --dir) DIR="$2" ;;
          --domain) DOMAIN="$2" ;;
          --http-port) HTTP_PORT="$2" ;;
          --https-port) HTTPS_PORT="$2" ;;
          --trusted-proxies) TRUSTED_PROXIES="$2" ;;
          --proxy-hops) PROXY_HOPS="$2" ;;
          --public-scheme) PUBLIC_SCHEME="$2" ;;
          --bind-address) BIND_ADDRESS="$2" ;;
          --admin-email) ADMIN_EMAIL="$2" ;;
          --version) VERSION="$2" ;;
          --worker-region) WORKER_REGION="$2" ;;
          --worker-concurrency) WORKER_CONCURRENCY="$2" ;;
          --s3-bucket) S3_BUCKET="$2" ;;
          --s3-region) S3_REGION="$2" ;;
          --s3-endpoint) S3_ENDPOINT="$2" ;;
          --s3-public-endpoint) S3_PUBLIC_ENDPOINT="$2" ;;
          --s3-path-style) S3_PATH_STYLE="$2" ;;
          --s3-access-key-id) S3_KEY_ID="$2" ;;
        esac
        PASSED_FLAGS="$PASSED_FLAGS$1 "
        shift
        ;;
      --database-url | --redis-url | --s3-secret-key | --s3-secret-access-key)
        usage_error "$1 is not accepted: a secret on the command line shows up in the process list. Use the environment variable STATTER_$(printf '%s' "${1#--}" | tr 'a-z-' 'A-Z_' | sed 's/_ACCESS_KEY$/_KEY/')"
        ;;
      --allow-private-targets) ALLOW_PRIVATE=true; PASSED_FLAGS="$PASSED_FLAGS$1 " ;;
      --behind-proxy) BEHIND_PROXY=true; PASSED_FLAGS="$PASSED_FLAGS$1 " ;;
      --allow-any-proxy) ALLOW_ANY_PROXY=true ;;
      --direct) SET_DIRECT=true; PASSED_FLAGS="$PASSED_FLAGS$1 " ;;
      --no-private-targets) NO_PRIVATE=true; PASSED_FLAGS="$PASSED_FLAGS$1 " ;;
      --no-storage) NO_STORAGE=true; PASSED_FLAGS="$PASSED_FLAGS$1 " ;;
      --bundled-database) BUNDLED_DB=true; PASSED_FLAGS="$PASSED_FLAGS$1 " ;;
      --bundled-redis) BUNDLED_REDIS=true; PASSED_FLAGS="$PASSED_FLAGS$1 " ;;
      --yes | -y) ASSUME_YES=true ;;
      --install-docker) INSTALL_DOCKER=true ;;
      --dry-run) DRY_RUN=true ;;
      --local) LOCAL=true ;;
      --force) FORCE=true ;;
      --no-bootstrap-admin) NO_BOOTSTRAP=true ;;
      --no-backup) NO_BACKUP=true ;;
      --build-only) BUILD_ONLY=true ;;
      --rebuild) REBUILD=true ;;
      --reset-data) RESET_DATA=true ;;
      -h | --help) usage; exit 0 ;;
      *) usage_error "unknown argument: $1" ;;
    esac
    shift
  done

  VERSION="${VERSION#v}"
  if [ "$VERSION" != latest ] && ! boot_valid_version "$VERSION"; then
    usage_error "--version must look like 1.2.3 or be 'latest'"
  fi
  if [ -n "$ADMIN_EMAIL" ] && [ "$NO_BOOTSTRAP" = true ]; then
    usage_error "--admin-email and --no-bootstrap-admin contradict each other"
  fi
  check_port_flag
  # Before anything is created; the screens check their own answers again in gather_inputs.
  if [ "$CMD" = install ]; then check_advanced_inputs; fi
  if [ "$LOCAL" != true ] && { [ "$BUILD_ONLY" = true ] || [ "$REBUILD" = true ]; }; then
    usage_error "--build-only and --rebuild need --local: release images are pulled, not built"
  fi
  if [ "$BUILD_ONLY" = true ] && [ "$CMD" != install ]; then usage_error "--build-only is an install option"; fi
  if [ "$CMD" != configure ] && [ "$SET_DIRECT$NO_PRIVATE$NO_STORAGE$BUNDLED_DB$BUNDLED_REDIS" != falsefalsefalsefalsefalse ]; then
    usage_error "--direct, --no-private-targets, --no-storage, --bundled-database and --bundled-redis are configure options"
  fi
  if ! printf '%s' "$IMAGE_PREFIX" | grep -Eq '^[a-z0-9][a-z0-9._/-]*$'; then
    usage_error "STATTER_IMAGE_PREFIX is not a valid image name prefix"
  fi
}

tui_valid_version() { [ "${1#v}" = latest ] || boot_valid_version "${1#v}"; }
tui_valid_dir() { case "$1" in /*) return 0 ;; esac; return 1; }
# The URL goes into .env unquoted: none of $ " ' # either.
tui_valid_http_url() { statter_valid_url "$1" && ! printf '%s' "$1" | grep -q '[$"'"'"'#]'; }
tui_valid_key_id() { printf '%s' "$1" | grep -Eq '^[A-Za-z0-9._/+=-]+$'; }
# A secret goes into .env unquoted: no whitespace, "$" (compose expands it), quotes or " #".
tui_valid_secret() {
  case "$1" in *[[:space:]]* | *'$'* | *'"'* | *"'"* | *'#'*) return 1 ;; esac
  [ -n "$1" ]
}
tui_valid_region() { case "$1" in eu | ua | us | asia) return 0 ;; esac; return 1; }
tui_valid_concurrency() { printf '%s' "$1" | grep -Eq '^[1-9][0-9]{0,2}$' && [ "$1" -le 200 ]; }
tui_valid_hops() { case "$1" in [1-9]) return 0 ;; esac; return 1; }
tui_valid_scheme() { case "$1" in http | https) return 0 ;; esac; return 1; }
# proxy_entries <list>: the entries of a comma- and/or space-separated list, one per line.
proxy_entries() { printf '%s\n' "$1" | tr ', ' '\n\n' | grep -v '^$' || true; }
# proxy_list <list>: the same entries space-separated, as Caddy's trusted_proxies takes them.
proxy_list() { proxy_entries "$1" | tr '\n' ' ' | sed 's/ *$//'; }
# proxies_trust_any <list>: true when an entry is a /0 (every address).
proxies_trust_any() { proxy_entries "$1" | grep -q '/0$'; }
tui_valid_trusted_proxies() {
  local e
  TUI_VALID_ERR=""
  [ -n "$(proxy_entries "$1")" ] || { TUI_VALID_ERR="Name at least one address or CIDR of your proxy."; return 1; }
  while IFS= read -r e; do
    [ -n "$e" ] && [ "$e" != private_ranges ] || continue
    statter_valid_cidr "$e" || { TUI_VALID_ERR="'$e' is not an IPv4/IPv6 address or CIDR (like 172.17.0.1/32 or 2001:db8::/32)."; return 1; }
  done <<EOF
$(proxy_entries "$1")
EOF
  return 0
}

# url_parse <url> <schemes, space-separated>: sets URL_SCHEME, URL_USER and URL_PASS (as written,
# %-encoded), URL_HOST, URL_PORT (empty = the default), URL_PATH and URL_QUERY. On a problem: 1,
# and URL_ERR says what to change. Anything ambiguous is refused rather than guessed: an "@",
# "/" or "?" of a password must be %-encoded. The URL is never printed.
url_parse() {
  local url="$1" schemes=" $2 " rest auth tail userinfo hostport want="" s
  URL_SCHEME=""; URL_USER=""; URL_PASS=""; URL_HOST=""; URL_PORT=""; URL_PATH=""; URL_QUERY=""; URL_ERR=""
  for s in $2; do want="${want:+$want or }$s://"; done
  case "$url" in
    *://*) URL_SCHEME="${url%%://*}" ;;
    *) URL_ERR="must start with $want"; return 1 ;;
  esac
  case "$schemes" in *" $URL_SCHEME "*) ;; *) URL_ERR="must start with $want"; return 1 ;; esac
  case "$url" in
    *[[:space:]]*) URL_ERR="contains a space; write it as %20"; return 1 ;;
    *'$'*) URL_ERR='contains "$", which docker compose would expand; write it as %24'; return 1 ;;
    *'#'*) URL_ERR='contains "#"; write it as %23'; return 1 ;;
    *'"'* | *"'"* | *'`'* | *'\'*) URL_ERR="contains a quote or a backslash; %-encode it (\" %22, ' %27, \\ %5C)"; return 1 ;;
  esac
  rest="${url#*://}"
  auth="${rest%%[/?]*}"
  tail="${rest:${#auth}}"
  case "$auth" in
    *@*) userinfo="${auth%@*}"; hostport="${auth##*@}" ;;
    *)
      userinfo=""
      hostport="$auth"
      case "$tail" in *@*) URL_ERR='the password seems to contain "/" or "?": write them as %2F and %3F'; return 1 ;; esac
      ;;
  esac
  case "$userinfo" in *@*) URL_ERR='an "@" in the user name or password must be written as %40'; return 1 ;; esac
  if printf '%s' "$userinfo" | grep -Eq '%([^0-9A-Fa-f]|[0-9A-Fa-f][^0-9A-Fa-f]|[0-9A-Fa-f]?$)'; then
    URL_ERR='a "%" in the user name or password must be written as %25'
    return 1
  fi
  case "$userinfo" in
    *:*) URL_USER="${userinfo%%:*}"; URL_PASS="${userinfo#*:}" ;;
    *) URL_USER="$userinfo" ;;
  esac
  case "$hostport" in
    \[*\]:*) URL_HOST="${hostport%%]*}]"; URL_PORT="${hostport##*]:}" ;;
    \[*\]) URL_HOST="$hostport" ;;
    *:*:*) URL_ERR="write an IPv6 address in brackets: [2001:db8::1]:5432"; return 1 ;;
    *:*) URL_HOST="${hostport%%:*}"; URL_PORT="${hostport#*:}" ;;
    *) URL_HOST="$hostport" ;;
  esac
  [ -n "$URL_HOST" ] || { URL_ERR="has no host"; return 1; }
  if ! printf '%s' "$URL_HOST" | grep -Eq '^([A-Za-z0-9_]([A-Za-z0-9_.-]*[A-Za-z0-9_])?|\[[0-9A-Fa-f:.]+\])$'; then
    URL_ERR="the host is not a valid name or address"
    return 1
  fi
  if [ -n "$URL_PORT" ] && ! { printf '%s' "$URL_PORT" | grep -Eq '^[0-9]{1,5}$' && [ "$URL_PORT" -ge 1 ] && [ "$URL_PORT" -le 65535 ]; }; then
    URL_ERR="the port must be a number from 1 to 65535"
    return 1
  fi
  case "$(printf '%s' "$URL_HOST" | tr '[:upper:]' '[:lower:]')" in
    localhost | *.localhost | 127.* | 0.0.0.0 | \[::1\] | \[::\] | \[0:0:0:0:0:0:0:1\])
      URL_ERR="points at $URL_HOST, which inside a container is the container itself. Use the server's address, or host.docker.internal for a server on this machine"
      return 1
      ;;
  esac
  URL_PATH="${tail%%\?*}"
  case "$tail" in *\?*) URL_QUERY="${tail#*\?}" ;; esac
  return 0
}

# url_param <name>: its value in URL_QUERY (of the last url_parse).
url_param() {
  local IFS='&' p
  for p in $URL_QUERY; do
    case "$p" in "$1="*) printf '%s' "${p#*=}"; return 0 ;; esac
  done
  return 1
}

# url_password <url>: the password as written, without parsing rules (for masking only: when in
# doubt it takes more than the password).
url_password() {
  local r="${1#*://}"
  case "$r" in *@*) r="${r%@*}" ;; *) return 0 ;; esac
  case "$r" in *:*) printf '%s' "${r#*:}" ;; esac
}

# Validators for the screens and flags: on a problem they leave the reason in TUI_VALID_ERR.
tui_valid_database_url() {
  local mode
  TUI_VALID_ERR=""
  url_parse "$1" "postgres postgresql" || { TUI_VALID_ERR="Not usable: $URL_ERR."; return 1; }
  if [ -z "$URL_PASS" ]; then TUI_VALID_ERR="The URL needs a password: postgres://user:password@host:5432/db"; return 1; fi
  case "$URL_PATH" in /?*) ;; *) TUI_VALID_ERR="The URL needs the database name at the end: ...@host:5432/statter"; return 1 ;; esac
  case "${URL_PATH#/}" in */*) TUI_VALID_ERR="The database name cannot contain \"/\"."; return 1 ;; esac
  if mode="$(url_param sslmode)"; then
    case "$mode" in
      disable | prefer | require | verify-ca | verify-full | no-verify) ;;
      *) TUI_VALID_ERR="sslmode must be disable, require, verify-ca, verify-full or no-verify."; return 1 ;;
    esac
  fi
  return 0
}

tui_valid_redis_url() {
  TUI_VALID_ERR=""
  url_parse "$1" "redis rediss" || { TUI_VALID_ERR="Not usable: $URL_ERR."; return 1; }
  case "$URL_PATH" in "" | / | /[0-9] | /[0-9][0-9]) ;; *) TUI_VALID_ERR="After the host only a database number may follow: .../0"; return 1 ;; esac
  return 0
}

# external_warnings: TLS settings that weaken an external connection are said out loud.
external_warnings() {
  local mode
  if [ -n "$DATABASE_URL" ] && url_parse "$DATABASE_URL" "postgres postgresql"; then
    mode="$(url_param sslmode || true)"
    case "$mode" in
      no-verify) warn "DATABASE_URL has sslmode=no-verify: the connection is encrypted, but the server certificate is NOT checked (open to a man in the middle). Use verify-full (with STATTER_CA_FILE for a private CA)" ;;
      disable | "")
        case "$URL_HOST" in
          host.docker.internal | *.internal | 10.* | 192.168.* | 172.1[6-9].* | 172.2[0-9].* | 172.3[01].*) ;;
          *) warn "DATABASE_URL has no sslmode: the database connection to $URL_HOST is not encrypted. Managed databases want ?sslmode=verify-full" ;;
        esac
        ;;
    esac
  fi
}

tui_passed() { case "$PASSED_FLAGS" in *" $1 "*) return 0 ;; esac; return 1; }

tui_valid_bind_address() { [ "$1" = - ] || statter_valid_ipv4 "$1"; }
tui_valid_http_url_or_clear() { [ "$1" = - ] || tui_valid_http_url "$1"; }

# The Advanced settings, from the flags, the environment or the screens; the same rules either way.
# Messages name the setting, never the value of a secret.
check_advanced_inputs() {
  local p
  for p in "$HTTP_PORT" "$HTTPS_PORT"; do
    if [ -n "$p" ] && ! statter_valid_port "$p"; then usage_error "--http-port / --https-port must be a number from 1024 to 65535"; fi
  done
  if [ -n "$HTTPS_PORT" ] && [ "$HTTPS_PORT" = "${HTTP_PORT:-7828}" ]; then usage_error "--http-port and --https-port must differ"; fi
  if [ -n "$BIND_ADDRESS" ] && ! statter_valid_ipv4 "$BIND_ADDRESS"; then usage_error "--bind-address must be an IPv4 address, like 127.0.0.1"; fi
  check_proxy_inputs
  if [ -n "$WORKER_REGION" ] && ! tui_valid_region "$WORKER_REGION"; then usage_error "--worker-region must be eu, ua, us or asia"; fi
  if [ -n "$WORKER_CONCURRENCY" ] && ! tui_valid_concurrency "$WORKER_CONCURRENCY"; then usage_error "--worker-concurrency must be a number from 1 to 200"; fi
  if [ -n "$S3_BUCKET" ]; then
    statter_valid_bucket "$S3_BUCKET" || usage_error "--s3-bucket: '$S3_BUCKET' is not a valid bucket name (3-63 characters: a-z, 0-9, '.' and '-')"
    if [ -n "$S3_REGION" ] && ! statter_valid_s3_region "$S3_REGION"; then usage_error "--s3-region: letters, digits and '-' only"; fi
    if [ -n "$S3_ENDPOINT" ] && ! tui_valid_http_url "$S3_ENDPOINT"; then usage_error "--s3-endpoint must be an http(s) URL without spaces"; fi
    if [ -n "$S3_PUBLIC_ENDPOINT" ] && ! tui_valid_http_url "$S3_PUBLIC_ENDPOINT"; then usage_error "--s3-public-endpoint must be an http(s) URL without spaces"; fi
    case "$S3_PATH_STYLE" in "" | true | false) ;; *) usage_error "--s3-path-style must be true or false" ;; esac
    [ -n "$S3_KEY_ID" ] || usage_error "--s3-bucket needs --s3-access-key-id"
    tui_valid_key_id "$S3_KEY_ID" || usage_error "--s3-access-key-id: letters, digits and ._/+=- only"
    [ -n "$S3_SECRET" ] || usage_error "--s3-bucket needs the secret access key in STATTER_S3_SECRET_KEY (it is never taken as an argument)"
    tui_valid_secret "$S3_SECRET" || usage_error "STATTER_S3_SECRET_KEY must not contain spaces, quotes, '\$' or '#'"
  elif [ -n "$S3_REGION$S3_ENDPOINT$S3_PUBLIC_ENDPOINT$S3_PATH_STYLE$S3_KEY_ID" ]; then
    usage_error "the --s3-* options need --s3-bucket"
  fi
  if [ -n "$DATABASE_URL" ] && ! tui_valid_database_url "$DATABASE_URL"; then usage_error "STATTER_DATABASE_URL: $TUI_VALID_ERR"; fi
  if [ -n "$REDIS_URL" ] && ! tui_valid_redis_url "$REDIS_URL"; then usage_error "STATTER_REDIS_URL: $TUI_VALID_ERR"; fi
}

# --behind-proxy and its options. The domain is checked again in gather_inputs, after the questions.
check_proxy_inputs() {
  if [ "$BEHIND_PROXY" != true ]; then
    if [ -n "$TRUSTED_PROXIES$PROXY_HOPS$PUBLIC_SCHEME" ] || [ "$ALLOW_ANY_PROXY" = true ]; then
      usage_error "--trusted-proxies, --proxy-hops, --public-scheme and --allow-any-proxy need --behind-proxy"
    fi
    return 0
  fi
  if [ "$ASSUME_YES" = true ] && [ -z "$DOMAIN" ]; then usage_error "--behind-proxy needs --domain <host>: the name your proxy serves"; fi
  [ -n "$TRUSTED_PROXIES" ] || usage_error "--behind-proxy needs --trusted-proxies <cidr,...>: the addresses of your proxy as Statter sees them (a proxy on this machine: 172.16.0.0/12). X-Forwarded-For is taken only from them, so a client cannot forge its IP"
  tui_valid_trusted_proxies "$TRUSTED_PROXIES" || usage_error "--trusted-proxies: $TUI_VALID_ERR"
  if proxies_trust_any "$TRUSTED_PROXIES" && [ "$ALLOW_ANY_PROXY" != true ]; then
    usage_error "--trusted-proxies has a /0 range: ANY client could forge X-Forwarded-For, pose as any IP and get around the rate limits. Name your proxy's addresses, or add --allow-any-proxy if you really mean it"
  fi
  if [ -n "$PROXY_HOPS" ] && ! tui_valid_hops "$PROXY_HOPS"; then usage_error "--proxy-hops must be a number from 1 to 9"; fi
  if [ -n "$PUBLIC_SCHEME" ] && ! tui_valid_scheme "$PUBLIC_SCHEME"; then usage_error "--public-scheme must be https or http"; fi
  return 0
}

advanced_warnings() {
  external_warnings
  if [ "$BEHIND_PROXY" = true ]; then
    if proxies_trust_any "$TRUSTED_PROXIES"; then
      warn "TRUSTED_PROXIES trusts every address (/0): any client can forge X-Forwarded-For and get around the rate limits"
    elif proxy_entries "$TRUSTED_PROXIES" | grep -qx private_ranges; then
      warn "TRUSTED_PROXIES includes private_ranges: every host of your private networks (other containers, the LAN) can set X-Forwarded-For. Fine when only your proxy reaches Statter"
    fi
  fi
  if [ "$ALLOW_PRIVATE" = true ]; then
    warn "monitors may reach private networks (WORKER_ALLOW_PRIVATE_TARGETS=true): whoever can create a monitor can probe your LAN, other containers and cloud metadata"
  fi
}

# service_mode <url> <schemes>: "bundled", or "external (host:port)" without user and password.
service_mode() {
  if [ -z "$1" ]; then printf 'bundled'; return 0; fi
  if url_parse "$1" "$2"; then printf 'external (%s%s%s)' "$URL_HOST" "${URL_PORT:+:$URL_PORT}" "$( [ "$URL_SCHEME" = rediss ] && printf ', TLS' || { m="$(url_param sslmode || true)"; [ -n "$m" ] && printf ', sslmode=%s' "$m"; } )"
  else printf 'external (unreadable URL)'; fi
}
