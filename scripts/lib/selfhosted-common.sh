#!/usr/bin/env bash
# Source it, do not run it. Secrets are never printed by these functions.
# Written for bash 3.2+ (macOS) and does not rely on the caller's `set -e`.

statter_hex() { openssl rand -hex "$1"; }
statter_b64() { openssl rand -base64 32 | tr -d '\n'; }

# 32 hex characters (128 bits): passes the API's rules (>= 12 characters, not a placeholder)
# and contains nothing a shell, a .env file or a URL could misread.
statter_admin_password() { statter_hex 16; }

statter_valid_domain() {
  printf '%s' "$1" | grep -Eq '^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$'
}

# Deliberately stricter than the API's pattern: the value goes into a .env file unquoted.
statter_valid_email() {
  printf '%s' "$1" | grep -Eq '^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$'
}

# Never sources the file: it may hold arbitrary text.
statter_env_get() {
  { grep -E "^$2=." "$1" 2>/dev/null || true; } | head -n 1 | cut -d= -f2-
}

statter_env_set() {
  local file="$1" key="$2" value="$3" tmp line found=false
  tmp="$(mktemp "${file}.XXXXXX")" || return 1
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      "$key="*)
        line="$key=$value"
        found=true
        ;;
    esac
    printf '%s\n' "$line"
  done <"$file" >"$tmp" || { rm -f "$tmp"; return 1; }
  if [ "$found" != true ]; then printf '%s=%s\n' "$key" "$value" >>"$tmp"; fi
  chmod --reference="$file" "$tmp" 2>/dev/null || chmod 600 "$tmp"
  mv -f "$tmp" "$file"
}

statter_env_unset() {
  local file="$1" key="$2" tmp line
  tmp="$(mktemp "${file}.XXXXXX")" || return 1
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      "$key="*) continue ;;
    esac
    printf '%s\n' "$line"
  done <"$file" >"$tmp" || { rm -f "$tmp"; return 1; }
  chmod 600 "$tmp"
  mv -f "$tmp" "$file"
}

statter_missing_keys() {
  local line key
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      [A-Z]*=*)
        key="${line%%=*}"
        # Removed on purpose once the first administrator exists.
        [ "$key" = BOOTSTRAP_ADMIN_PASSWORD ] && continue
        grep -Eq "^#? *$key=" "$2" 2>/dev/null || printf '%s\n' "$key"
        ;;
    esac
  done <"$1"
}

STATTER_KEPT_PASSWORDS=false

# statter_render_env <template> <output> <domain> <admin_email> <admin_password> <image_prefix> <version>
# POSTGRES_PASSWORD and REDIS_PASSWORD of an existing <output> are kept: those services only
# read their password when the volume is first created.
statter_render_env() {
  local template="$1" output="$2" domain="${3:-}" admin_email="${4:-}" admin_password="${5:-}"
  local image_prefix="${6:-}" version="${7:-}"
  local jwt internal monitor integration pg redis storage minio
  local old_pg old_redis tmp line key seen=" " old_umask

  jwt="$(statter_hex 32)" || return 1
  internal="$(statter_hex 32)" || return 1
  monitor="$(statter_b64)" || return 1
  integration="k1:$(statter_b64)" || return 1
  pg="$(statter_hex 24)" || return 1
  redis="$(statter_hex 24)" || return 1
  storage="$(statter_hex 24)" || return 1
  minio="$(statter_hex 24)" || return 1

  STATTER_KEPT_PASSWORDS=false
  if [ -e "$output" ]; then
    old_pg="$(statter_env_get "$output" POSTGRES_PASSWORD)"
    old_redis="$(statter_env_get "$output" REDIS_PASSWORD)"
    if [ -n "$old_pg" ]; then pg="$old_pg"; STATTER_KEPT_PASSWORDS=true; fi
    if [ -n "$old_redis" ]; then redis="$old_redis"; STATTER_KEPT_PASSWORDS=true; fi
  fi

  # The file is created with owner-only access before anything is written to it.
  old_umask="$(umask)"
  umask 077
  tmp="$(mktemp "${output}.XXXXXX")" || { umask "$old_umask"; return 1; }
  umask "$old_umask"

  # Line-by-line rewrite instead of sed: base64 values contain "/" and "+".
  while IFS= read -r line || [ -n "$line" ]; do
    key="${line%%=*}"
    case "$line" in
      JWT_SECRET=*) line="JWT_SECRET=$jwt" ;;
      INTERNAL_API_KEY=*) line="INTERNAL_API_KEY=$internal" ;;
      MONITOR_SECRETS_KEY=*) line="MONITOR_SECRETS_KEY=$monitor" ;;
      INTEGRATION_SECRETS_KEYS=*) line="INTEGRATION_SECRETS_KEYS=$integration" ;;
      POSTGRES_PASSWORD=*) line="POSTGRES_PASSWORD=$pg" ;;
      REDIS_PASSWORD=*) line="REDIS_PASSWORD=$redis" ;;
      AWS_SECRET_ACCESS_KEY=*) line="AWS_SECRET_ACCESS_KEY=$storage" ;;
      MINIO_ROOT_PASSWORD=*) line="MINIO_ROOT_PASSWORD=$minio" ;;
      BOOTSTRAP_ADMIN_EMAIL=*) [ -n "$admin_email" ] && line="BOOTSTRAP_ADMIN_EMAIL=$admin_email" ;;
      BOOTSTRAP_ADMIN_PASSWORD=*) [ -n "$admin_password" ] && line="BOOTSTRAP_ADMIN_PASSWORD=$admin_password" ;;
      STATTER_IMAGE_PREFIX=*) [ -n "$image_prefix" ] && line="STATTER_IMAGE_PREFIX=$image_prefix" ;;
      STATTER_VERSION=*) [ -n "$version" ] && line="STATTER_VERSION=$version" ;;
    esac
    if [ -n "$domain" ]; then
      case "$line" in
        APP_SCHEME=*) line="APP_SCHEME=https" ;;
        APP_DOMAIN=*) line="APP_DOMAIN=$domain" ;;
        STATUS_DOMAIN=*) line="STATUS_DOMAIN=status.$domain" ;;
        STORAGE_DOMAIN=*) line="STORAGE_DOMAIN=storage.$domain" ;;
        AWS_PUBLIC_ENDPOINT=*) line="AWS_PUBLIC_ENDPOINT=https://storage.$domain" ;;
      esac
    fi
    case "$line" in
      [A-Z]*=*) seen="$seen${line%%=*} " ;;
    esac
    printf '%s\n' "$line"
  done <"$template" >"$tmp" || { rm -f "$tmp"; return 1; }

  # Optional keys the template may only carry as comments: appended (the last value wins).
  {
    case "$seen" in *" BOOTSTRAP_ADMIN_EMAIL "*) ;; *) [ -n "$admin_email" ] && printf 'BOOTSTRAP_ADMIN_EMAIL=%s\n' "$admin_email" ;; esac
    case "$seen" in *" BOOTSTRAP_ADMIN_PASSWORD "*) ;; *) [ -n "$admin_password" ] && printf 'BOOTSTRAP_ADMIN_PASSWORD=%s\n' "$admin_password" ;; esac
    case "$seen" in *" STATTER_IMAGE_PREFIX "*) ;; *) [ -n "$image_prefix" ] && printf 'STATTER_IMAGE_PREFIX=%s\n' "$image_prefix" ;; esac
    case "$seen" in *" STATTER_VERSION "*) ;; *) [ -n "$version" ] && printf 'STATTER_VERSION=%s\n' "$version" ;; esac
    true
  } >>"$tmp" || { rm -f "$tmp"; return 1; }

  chmod 600 "$tmp" && mv -f "$tmp" "$output" || { rm -f "$tmp"; return 1; }
}

# The one place a generated secret is shown.
statter_print_admin_box() {
  cat <<EOF

  ┌──────────────────────────────────────────────────────────────────────┐
  │  FIRST ADMINISTRATOR — SAVE THIS NOW, IT WILL NOT BE SHOWN AGAIN     │
  │                                                                      │
  │    email:     $1
  │    password:  $2
  │                                                                      │
  │  The password is also in .env as BOOTSTRAP_ADMIN_PASSWORD. Once you  │
  │  have signed in, remove it:  install.sh forget-admin-password        │
  └──────────────────────────────────────────────────────────────────────┘

EOF
}
