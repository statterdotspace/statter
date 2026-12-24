#!/usr/bin/env bash
#   scripts/selfhosted-init.sh                    # quick start: http://localhost:7828
#   scripts/selfhosted-init.sh --http-port 9100   # quick start on another port (HTTPS: --https-port, default 9101; not with --domain)
#   scripts/selfhosted-init.sh --domain statter.example.com   # ports 80 and 443
#   scripts/selfhosted-init.sh --admin-email you@example.com   # first administrator, password shown once
#   scripts/selfhosted-init.sh --force            # overwrite an existing .env (app secrets change, DB/Redis passwords are kept)
#
# Secrets are never printed, except the generated first-administrator password, which is shown once.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/selfhosted-common.sh
. "$SCRIPT_DIR/lib/selfhosted-common.sh"

if [ -f "$SCRIPT_DIR/../infra/docker/.env.selfhosted.example" ]; then
  DEFAULT_TEMPLATE="$SCRIPT_DIR/../infra/docker/.env.selfhosted.example"
  DEFAULT_OUTPUT="$SCRIPT_DIR/../infra/docker/.env"
else
  DEFAULT_TEMPLATE="$SCRIPT_DIR/.env.selfhosted.example"
  DEFAULT_OUTPUT="$SCRIPT_DIR/.env"
fi
TEMPLATE="${STATTER_ENV_TEMPLATE:-$DEFAULT_TEMPLATE}"
OUTPUT="$DEFAULT_OUTPUT"
FORCE=false
DOMAIN=""
ADMIN_EMAIL=""
HTTP_PORT=""
HTTPS_PORT=""

usage() {
  echo "Usage: $0 [--domain <host> | --http-port <n> [--https-port <n>]] [--admin-email <email>] [--force] [--output <path>]"
}

while [ $# -gt 0 ]; do
  case "$1" in
    --force) FORCE=true ;;
    --domain | --admin-email | --http-port | --https-port | --output)
      [ $# -ge 2 ] || usage_error "$1 needs a value"
      case "$1" in
        --domain) DOMAIN="$2" ;;
        --admin-email) ADMIN_EMAIL="$2" ;;
        --http-port) HTTP_PORT="$2" ;;
        --https-port) HTTPS_PORT="$2" ;;
        --output) OUTPUT="$2" ;;
      esac
      shift
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *) usage_error "unknown option: $1" ;;
  esac
  shift
done

have openssl || die "openssl is required"
[ -f "$TEMPLATE" ] || die "template not found: $TEMPLATE"

if [ -e "$OUTPUT" ] && [ "$FORCE" != true ]; then
  die "$OUTPUT already exists. Re-run with --force to overwrite it (new secrets cannot decrypt data sealed with the old ones: monitor passwords, license)."
fi

if [ -n "$DOMAIN" ] && ! statter_valid_domain "$DOMAIN"; then usage_error "--domain must be a bare hostname (no scheme, port or path)"; fi
if [ -n "$HTTP_PORT$HTTPS_PORT" ] && [ -n "$DOMAIN" ]; then
  usage_error "--http-port / --https-port cannot be combined with --domain: certificates are issued over ports 80 and 443"
fi
for p in "$HTTP_PORT" "$HTTPS_PORT"; do
  if [ -n "$p" ] && ! statter_valid_port "$p"; then usage_error "--http-port / --https-port must be a number from 1024 to 65535"; fi
done
if [ -n "$HTTP_PORT" ] && [ "$HTTP_PORT" = "$HTTPS_PORT" ]; then usage_error "--http-port and --https-port must differ"; fi
if [ -n "$ADMIN_EMAIL" ] && ! statter_valid_email "$ADMIN_EMAIL"; then usage_error "--admin-email is not a valid email address"; fi

ADMIN_PASSWORD=""
if [ -n "$ADMIN_EMAIL" ]; then ADMIN_PASSWORD="$(statter_admin_password)"; fi

statter_render_env "$TEMPLATE" "$OUTPUT" "$DOMAIN" "$ADMIN_EMAIL" "$ADMIN_PASSWORD" "" "" "$HTTP_PORT" "$HTTPS_PORT"

echo "Wrote $OUTPUT (mode 600). Secrets were generated and are not shown."
if [ "$STATTER_KEPT_PASSWORDS" = true ]; then
  echo "Kept the existing POSTGRES_PASSWORD and REDIS_PASSWORD (they only apply to a new volume)."
  warn "MONITOR_SECRETS_KEY and INTEGRATION_SECRETS_KEYS changed; stored monitor passwords, integrations and the license cannot be decrypted."
fi
echo
echo "Next:"
echo "  docker compose -f infra/docker/docker-compose.selfhosted.yml up -d --build"
if [ -n "$DOMAIN" ]; then
  echo "Point DNS for $DOMAIN and status.$DOMAIN at this host first (ports 80 and 443 open)."
else
  echo "Then open http://localhost:$STATTER_PUBLIC_PORT"
  echo "(Port taken? Edit HTTP_PORT, HTTPS_PORT and PUBLIC_PORT in $OUTPUT before the first start.)"
fi

# Warnings go to stderr so they stay visible when stdout is redirected.
{
  echo
  echo "NOTE: until mail is set up (Settings → Instance after the first sign-in), login/OTP codes are printed to docker compose logs api."
  if [ -z "$ADMIN_EMAIL" ]; then
    echo "Tip: re-run with --admin-email <you@example.com> (or set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD in $OUTPUT"
    echo "before the first start), so the first administrator is you and not whoever registers first."
  fi
} >&2

if [ -n "$ADMIN_EMAIL" ]; then
  statter_print_admin_box "$ADMIN_EMAIL" "$ADMIN_PASSWORD"
  echo "After your first sign-in remove BOOTSTRAP_ADMIN_PASSWORD from $OUTPUT and run 'up -d api'."
fi
