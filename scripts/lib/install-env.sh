#!/usr/bin/env bash
# shellcheck disable=SC2034 # the modules share their globals (install-core.sh): shellcheck sees one file
# Source it, do not run it: install.sh loads it (see STATTER_INSTALL_LIBS in selfhosted-common.sh).
# The new .env: what the Advanced settings put into it, and the data volume of an earlier
# installation.

# What the Advanced settings change in a new .env, as STATTER_RENDER_SET / STATTER_RENDER_DROP.
# COMPOSE_PROFILES is always written: it decides whether the bundled database and redis run.
advanced_render_set() {
  local profiles="" set="" drop=""
  if [ -n "$DATABASE_URL" ]; then
    set="${set}DATABASE_URL=$DATABASE_URL"$'\n'
    drop="$drop POSTGRES_USER POSTGRES_PASSWORD POSTGRES_DB"
  else
    profiles="bundled-db"
  fi
  if [ -n "$REDIS_URL" ]; then
    set="${set}REDIS_URL=$REDIS_URL"$'\n'
    drop="$drop REDIS_PASSWORD"
  else
    profiles="${profiles:+$profiles,}bundled-redis"
  fi
  set="${set}COMPOSE_PROFILES=$profiles"$'\n'
  if [ "$BEHIND_PROXY" = true ]; then
    install_ports
    set="${set}PROXY_MODE=behind"$'\n'"APP_SCHEME=${PUBLIC_SCHEME:-https}"$'\n'
    set="${set}HTTP_PORT=$STATTER_HTTP_PORT"$'\n'"HTTPS_PORT=$STATTER_HTTPS_PORT"$'\n'"PUBLIC_PORT="$'\n'
    set="${set}TRUSTED_PROXIES=$(proxy_list "$TRUSTED_PROXIES")"$'\n'"TRUST_PROXY_HOPS=$((${PROXY_HOPS:-1} + 1))"$'\n'
  fi
  if [ -n "$BIND_ADDRESS" ]; then set="${set}BIND_ADDRESS=$BIND_ADDRESS"$'\n'; fi
  if [ -n "$WORKER_REGION" ]; then set="${set}WORKER_REGION=$WORKER_REGION"$'\n'; fi
  if [ -n "$WORKER_CONCURRENCY" ]; then set="${set}WORKER_CONCURRENCY=$WORKER_CONCURRENCY"$'\n'; fi
  if [ "$ALLOW_PRIVATE" = true ]; then set="${set}WORKER_ALLOW_PRIVATE_TARGETS=true"$'\n'; fi
  if [ -n "$S3_BUCKET" ]; then
    set="${set}AWS_S3_BUCKET=$S3_BUCKET"$'\n'"AWS_REGION=${S3_REGION:-us-east-1}"$'\n'
    set="${set}AWS_ENDPOINT=${S3_ENDPOINT%/}"$'\n'
    if [ -z "$S3_PUBLIC_ENDPOINT" ]; then S3_PUBLIC_ENDPOINT="$S3_ENDPOINT"; fi
    set="${set}AWS_PUBLIC_ENDPOINT=${S3_PUBLIC_ENDPOINT%/}"$'\n'
    if [ -z "$S3_PATH_STYLE" ]; then if [ -n "$S3_ENDPOINT" ]; then S3_PATH_STYLE=true; else S3_PATH_STYLE=false; fi; fi
    set="${set}AWS_FORCE_PATH_STYLE=$S3_PATH_STYLE"$'\n'"AWS_ACCESS_KEY_ID=$S3_KEY_ID"$'\n'
    set="${set}AWS_SECRET_ACCESS_KEY=$S3_SECRET"$'\n'
  fi
  STATTER_RENDER_SET="$set"
  STATTER_RENDER_DROP="${drop# }"
}

# One line per Advanced setting for a dry run; secrets as "<set>".
advanced_plan() {
  if [ "$BEHIND_PROXY" = true ]; then
    plan "  proxy: behind your reverse proxy (TLS ends there; Caddy issues no certificates): public ${PUBLIC_SCHEME:-https}://${DOMAIN:-<domain>}, Caddy on ${BIND_ADDRESS:-every interface}, port ${HTTP_PORT:-${STATTER_QUICKSTART_HTTP_PORT:-7828}} (plain HTTP)"
    plan "  PROXY_MODE=behind TRUSTED_PROXIES=$(proxy_list "$TRUSTED_PROXIES") TRUST_PROXY_HOPS=$((${PROXY_HOPS:-1} + 1)) (your $((${PROXY_HOPS:-1})) + Caddy)"
  else
    plan "  proxy: direct (Caddy faces the internet${BIND_ADDRESS:+, published on $BIND_ADDRESS})"
  fi
  plan "  database: $(service_mode "$DATABASE_URL" "postgres postgresql")  redis: $(service_mode "$REDIS_URL" "redis rediss")"
  plan "  worker: region ${WORKER_REGION:-$STATTER_DEFAULT_REGION}, concurrency ${WORKER_CONCURRENCY:-10}, private targets $ALLOW_PRIVATE"
  if [ -n "$S3_BUCKET" ]; then
    plan "  storage: bucket $S3_BUCKET, region ${S3_REGION:-us-east-1}, endpoint ${S3_ENDPOINT:-AWS S3}, key id $S3_KEY_ID, secret <set>"
  else
    plan "  storage: off (statter storage set enables it later)"
  fi
}

setup_env() {
  local release_prefix="" release_version="" backup
  if [ "$LOCAL" != true ]; then release_prefix="$IMAGE_PREFIX"; release_version="$VERSION"; fi

  if [ -e "$ENV_FILE" ] && [ "$FORCE" != true ]; then
    say "Keeping the existing $ENV_FILE (secrets are not regenerated)."
    if [ -n "$DOMAIN$ADMIN_EMAIL$HTTP_PORT$HTTPS_PORT$BIND_ADDRESS$WORKER_REGION$WORKER_CONCURRENCY$S3_BUCKET$DATABASE_URL$REDIS_URL" ] || [ "$ALLOW_PRIVATE" = true ] || [ "$BEHIND_PROXY" = true ]; then
      warn "the install options (domain, admin email, ports, reverse proxy, workers, storage, database, redis) are ignored for an existing .env; use statter configure to change them (the domain: statter domain set)"
    fi
    if [ "$DRY_RUN" = true ]; then
      [ -n "$release_version" ] && plan "set STATTER_VERSION=$release_version in the existing .env"
      return 0
    fi
    if [ -n "$release_version" ]; then
      statter_env_set "$ENV_FILE" STATTER_VERSION "$release_version"
      [ -n "$(statter_env_get "$ENV_FILE" STATTER_IMAGE_PREFIX)" ] || statter_env_set "$ENV_FILE" STATTER_IMAGE_PREFIX "$release_prefix"
    fi
    return 0
  fi

  if [ -e "$ENV_FILE" ]; then
    warn "--force: the application secrets will change; data encrypted with the old MONITOR_SECRETS_KEY / INTEGRATION_SECRETS_KEYS (monitor passwords, license) becomes unreadable"
    if [ "$DRY_RUN" != true ]; then
      backup="$ENV_FILE.bak.$(date +%Y%m%d%H%M%S)"
      cp -p "$ENV_FILE" "$backup"
      say "Previous .env saved as $backup"
    fi
  fi

  if [ "$DRY_RUN" = true ]; then
    plan "write $ENV_FILE (mode 600) from the template with freshly generated secrets"
    install_ports
    plan "  HTTP_PORT=$STATTER_HTTP_PORT HTTPS_PORT=$STATTER_HTTPS_PORT PUBLIC_PORT=$STATTER_PUBLIC_PORT"
    advanced_plan
    plan "  APP_DOMAIN=${DOMAIN:-localhost} STATTER_VERSION=${release_version:-<local build>} image prefix=${release_prefix:-<local>}"
    if [ -n "$ADMIN_EMAIL" ]; then plan "  BOOTSTRAP_ADMIN_EMAIL=$ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD=<generated, shown once>"; fi
    return 0
  fi

  [ -f "$TEMPLATE" ] || die "template not found: $TEMPLATE"
  if [ -n "$ADMIN_EMAIL" ]; then GENERATED_ADMIN_PASSWORD="$(statter_admin_password)"; fi
  advanced_render_set
  statter_render_env "$TEMPLATE" "$ENV_FILE" "$DOMAIN" "$ADMIN_EMAIL" "$GENERATED_ADMIN_PASSWORD" "$release_prefix" "$release_version" "$HTTP_PORT" "$HTTPS_PORT" \
    || die "could not write $ENV_FILE"
  STATTER_RENDER_SET=""
  say "Wrote $ENV_FILE (mode 600). Secrets were generated and are not shown."
  say "Database: $(service_mode "$DATABASE_URL" "postgres postgresql"); Redis: $(service_mode "$REDIS_URL" "redis rediss")."
  if [ "$STATTER_KEPT_PASSWORDS" = true ]; then say "Kept the existing POSTGRES_PASSWORD / REDIS_PASSWORD of the bundled services (they only apply to a new volume)."; fi
}

# reset_volume <volume>: removes the containers that use it (they are left over from the earlier
# installation, or from a failed start), then the volume.
reset_volume() {
  local vol="$1" ids names
  ids="$(docker ps -aq --filter "volume=$vol" 2>/dev/null || true)"
  if [ -n "$ids" ]; then
    names="$(docker ps -a --filter "volume=$vol" --format '{{.Names}}' 2>/dev/null | tr '\n' ' ' || true)"
    say "Removing the containers that use $vol: ${names:-$ids}"
    # shellcheck disable=SC2086
    docker rm -f $ids >/dev/null || die "could not remove the containers that use $vol"
  fi
  docker volume rm "$vol" >/dev/null || die "could not delete the volume $vol"
  say "Deleted the volume $vol; the database starts empty with the new password."
}

# A new .env gets a new POSTGRES_PASSWORD, but Postgres reads it only when its volume is created:
# with the volume of an earlier installation still there, the API cannot sign in to the database
# ("password authentication failed"). Runs only when .env is about to be (re)written; --force over
# an .env that has POSTGRES_PASSWORD keeps it (statter_render_env), so the database still fits.
# Never deletes anything without --reset-data and --yes, or a confirmation on the terminal.
check_old_volume() {
  local vol restore="" f why stop_msg
  docker_enabled || return 0
  # An external database keeps its own password; the bundled volume is not used.
  [ -z "$DATABASE_URL" ] || return 0
  if [ -e "$ENV_FILE" ] && [ -n "$(env_get POSTGRES_PASSWORD)" ]; then return 0; fi
  vol="$(statter_compose_project "$COMPOSE_FILE")_postgres_data"
  docker volume ls -q 2>/dev/null | grep -qxF "$vol" || return 0
  for f in "$ENV_FILE".bak.*; do
    if [ -f "$f" ] && grep -q '^POSTGRES_PASSWORD=.' "$f" 2>/dev/null; then restore="$f"; fi
  done
  why="Found data of a previous installation (Docker volume $vol), and new secrets will not fit it: Postgres keeps the password it was created with, so Statter could not connect to its database."
  stop_msg="Nothing was deleted. Put the previous .env back${restore:+ (found: $restore)} and run again, or re-run with --reset-data --yes to delete the volume and ALL ITS DATA."
  if [ "$DRY_RUN" = true ]; then
    plan "$why"
    if [ "$RESET_DATA" = true ]; then
      plan "delete the volume $vol (and the containers that use it): ALL ITS DATA WOULD BE LOST"
    else
      plan "ask to restore ${restore:-the previous .env (none found)} or to delete the volume; with --yes: stop, delete nothing"
    fi
    return 0
  fi
  if [ "$RESET_DATA" = true ] && [ "$ASSUME_YES" = true ]; then
    warn "$why"
    warn "--reset-data --yes: deleting $vol. THE DATA IN IT IS LOST."
    reset_volume "$vol"
    return 0
  fi
  if [ "$TTY_OK" != true ]; then die "$why $stop_msg"; fi

  old_volume_choose "$why" "$restore" "$vol"

  case "$TUI_CHOICE" in
    0)
      if [ -e "$ENV_FILE" ]; then cp -p "$ENV_FILE" "$ENV_FILE.bak.$(date +%Y%m%d%H%M%S)"; fi
      cp -p "$restore" "$ENV_FILE"
      chmod 600 "$ENV_FILE"
      FORCE=false
      say "Restored $restore as $ENV_FILE; its secrets fit the existing data."
      ;;
    2)
      if ask_yes_no "Delete the Docker volume $vol? THE DATA WILL BE LOST (monitors, check history, users, settings). [y/N]" n; then
        reset_volume "$vol"
      else
        die "stopped. $stop_msg"
      fi
      ;;
    *) die "stopped. $stop_msg" ;;
  esac
}

# old_volume_choose <why> <previous .env or ""> <volume>: TUI_CHOICE 0 restore, 1 stop, 2 delete.
old_volume_choose() {
  TUI_CHOICE=1
  if [ "$RESET_DATA" = true ]; then
    TUI_CHOICE=2
  elif [ "$TUI_CAPTURE" = true ]; then
    if [ -n "$2" ]; then
      tui_menu "$(printf '%s\n' "$1" | fold -s -w "$TUI_W" | sed 's/ *$//')" 0 -- \
        "Restore the previous .env" "Use $(tui_tilde "$2"); its secrets fit the data. Nothing is deleted." \
        "Stop here" "Change nothing." \
        "Start from scratch" "Delete the volume $3. THE DATA WILL BE LOST."
    else
      tui_menu "$(printf '%s\n' "$1" "No backup of the previous .env was found." | fold -s -w "$TUI_W" | sed 's/ *$//')" 0 -- \
        "Stop here" "Change nothing; put the previous .env back by hand." \
        "Start from scratch" "Delete the volume $3. THE DATA WILL BE LOST."
      TUI_CHOICE=$((TUI_CHOICE + 1))
    fi
    TUI_DIRTY=true
  else
    printf '\n%s\n' "$1" >&2
    if [ -n "$2" ]; then printf '  1) Restore the previous .env (%s); nothing is deleted\n' "$2" >&2
    else printf '  1) (no backup of the previous .env was found)\n' >&2; fi
    printf '  2) Stop here; change nothing\n  3) Start from scratch: delete the volume %s (THE DATA WILL BE LOST)\n' "$3" >&2
    if [ -n "$2" ]; then ask "Choose [1]:"; else ask "Choose [2]:"; fi
    case "$REPLY_VALUE" in
      1) TUI_CHOICE=0 ;;
      3) TUI_CHOICE=2 ;;
      "") if [ -n "$2" ]; then TUI_CHOICE=0; fi ;;
    esac
    if [ "$TUI_CHOICE" -eq 0 ] && [ -z "$2" ]; then TUI_CHOICE=1; fi
  fi
}
