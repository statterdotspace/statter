#!/usr/bin/env bash
#   scripts/selfhosted-init.sh                    # quick start: http://localhost
#   scripts/selfhosted-init.sh --domain statter.example.com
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

usage() {
  echo "Usage: $0 [--domain <host>] [--admin-email <email>] [--force] [--output <path>]" >&2
}

while [ $# -gt 0 ]; do
  case "$1" in
    --force) FORCE=true ;;
    --domain)
      [ $# -ge 2 ] || { usage; exit 2; }
      DOMAIN="$2"
      shift
      ;;
    --admin-email)
      [ $# -ge 2 ] || { usage; exit 2; }
      ADMIN_EMAIL="$2"
      shift
      ;;
    --output)
      [ $# -ge 2 ] || { usage; exit 2; }
      OUTPUT="$2"
      shift
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      usage
      exit 2
      ;;
  esac
  shift
done

command -v openssl >/dev/null 2>&1 || { echo "openssl is required" >&2; exit 1; }
[ -f "$TEMPLATE" ] || { echo "Template not found: $TEMPLATE" >&2; exit 1; }

if [ -e "$OUTPUT" ] && [ "$FORCE" != true ]; then
  echo "$OUTPUT already exists. Re-run with --force to overwrite it." >&2
  echo "Note: new secrets cannot decrypt data sealed with the old ones (monitor passwords, license)." >&2
  exit 1
fi

if [ -n "$DOMAIN" ] && ! statter_valid_domain "$DOMAIN"; then
  echo "--domain must be a bare hostname (no scheme, port or path)" >&2
  exit 2
fi
if [ -n "$ADMIN_EMAIL" ] && ! statter_valid_email "$ADMIN_EMAIL"; then
  echo "--admin-email is not a valid email address" >&2
  exit 2
fi

ADMIN_PASSWORD=""
if [ -n "$ADMIN_EMAIL" ]; then ADMIN_PASSWORD="$(statter_admin_password)"; fi

statter_render_env "$TEMPLATE" "$OUTPUT" "$DOMAIN" "$ADMIN_EMAIL" "$ADMIN_PASSWORD" "" ""

echo "Wrote $OUTPUT (mode 600). Secrets were generated and are not shown."
if [ "$STATTER_KEPT_PASSWORDS" = true ]; then
  echo "Kept the existing POSTGRES_PASSWORD and REDIS_PASSWORD (they only apply to a new volume)."
  echo "WARNING: MONITOR_SECRETS_KEY and INTEGRATION_SECRETS_KEYS changed; stored monitor passwords, integrations and the license cannot be decrypted."
fi
echo
echo "Next:"
echo "  docker compose -f infra/docker/docker-compose.selfhosted.yml up -d --build"
if [ -n "$DOMAIN" ]; then
  echo "Point DNS for $DOMAIN, status.$DOMAIN and storage.$DOMAIN at this host first (ports 80 and 443 open)."
else
  echo "Then open http://localhost"
fi

# Warnings go to stderr so they stay visible when stdout is redirected.
{
  echo
  echo "WARNING: MAIL_DRIVER=log: login/OTP codes are printed to docker compose logs api; configure SMTP/Resend before real use."
  if [ -z "$ADMIN_EMAIL" ]; then
    echo "Tip: re-run with --admin-email <you@example.com> (or set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD in $OUTPUT"
    echo "before the first start), so the first administrator is you and not whoever registers first."
  fi
} >&2

if [ -n "$ADMIN_EMAIL" ]; then
  statter_print_admin_box "$ADMIN_EMAIL" "$ADMIN_PASSWORD"
  echo "After your first sign-in remove BOOTSTRAP_ADMIN_PASSWORD from $OUTPUT and run 'up -d api'."
fi
