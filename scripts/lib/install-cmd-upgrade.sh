#!/usr/bin/env bash
# shellcheck disable=SC2034 # the modules share their globals (install-core.sh): shellcheck sees one file
# Source it, do not run it: install.sh loads it (see STATTER_INSTALL_LIBS in selfhosted-common.sh).
# upgrade: backup, the new release, pull, restart; plain or on the install screen.

backup_database() {
  local file cid
  [ "$NO_BACKUP" = true ] && { warn "skipping the database backup (--no-backup)"; return 0; }
  if [ -n "$(env_get DATABASE_URL)" ]; then
    warn "external database: no backup is made here. Take a snapshot with your provider (or pg_dump) before upgrading; new releases may run migrations"
    if [ "$DRY_RUN" != true ] && [ "$TTY_OK" = true ] && ! ask_yes_no "Do you have a recent backup of the external database? [y/N]" n; then
      die "stopped: back up the external database first (or re-run with --no-backup / --yes)"
    fi
    return 0
  fi
  docker_enabled || { say "[skip-docker] backup skipped"; return 0; }
  cid="$(dc ps -q database 2>/dev/null || true)"
  if [ -z "$cid" ] || [ "$(docker inspect -f '{{.State.Running}}' "$cid" 2>/dev/null)" != true ]; then
    warn "the database container is not running; no backup was made"
    return 0
  fi
  if ! ask_yes_no "Back up the database to $DIR before upgrading? [Y/n]" y; then
    warn "no backup; make sure you have one"
    return 0
  fi
  file="$DIR/backup-$(date +%Y%m%d-%H%M%S).dump"
  if [ "$DRY_RUN" = true ]; then plan "pg_dump -Fc > $file"; return 0; fi
  if backup_step "$file"; then
    say "Backup written: $file (keep it with .env)"
  else
    rm -f "$file"
    die "the backup failed, so nothing was changed. Fix it, or pass --no-backup to continue without one."
  fi
}

# The dump itself; on the screens a step with a spinner.
backup_dump() { ( umask 077; dc exec -T database sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' >"$1" ); }
backup_step() {
  if [ "$TUI_CAPTURE" = true ]; then tui_job "Backing up the database" "Database backed up" plain backup_dump "$1"; return; fi
  backup_dump "$1"
}

# ---- upgrade on a terminal ----------------------------------------------------------------------
# The same steps as the plain upgrade on the install screen: was -> new first, the backup question,
# then download, files, pull (a bar per image), restart, health. A failed start shows the culprit's
# log and how to go back.
UPG_FROM=""
UPG_FILES=""
UPG_MISSING=""

upgrade_rollback_hint() {
  local b=""
  b="$(sed -n 's/^Backup written: \([^ ]*\).*/\1/p' "$TUI_LOG" 2>/dev/null | tail -n 1)"
  printf 'To go back: set STATTER_VERSION=%s in .env%s and run %s up -d; if the new release already migrated the database, restore %s first (pg_restore)' \
    "${UPG_FROM:-<the previous version>}" "$( [ -f "$DIR/docker-compose.yml.bak" ] && printf ', cp docker-compose.yml.bak docker-compose.yml' )" \
    "$(dc_hint)" "${b:-your backup}"
}

upgrade_info() { # <new version>
  local nl=$'\n' same=""
  if [ "$1" = "$UPG_FROM" ]; then same=" (the same release: its images are pulled again and the services recreated)"; fi
  printf '%s' "#Upgrade Statter$nl$nl"
  if [ "$LOCAL" = true ]; then
    printf '%s' "  Installed  local build$nl  New        $(tui_fit $((TUI_W - 13)) "built again from $(tui_tilde "$REPO_ROOT")")$nl"
  else
    printf '%s' "  Installed  ${UPG_FROM:-unknown}$nl  New        $1$same$nl"
  fi
  printf '%s' "  Location   $(tui_fit $((TUI_W - 13)) "$(tui_tilde "$DIR")")$nl$nl"
  printf '%s' "!New releases may run database migrations when the api starts; going back to the old version does not undo them. Back up first: the next screen asks.$nl"
  if [ -n "$(env_get DATABASE_URL)" ]; then printf '%s' "!External database: no backup is made here. Take a snapshot with your provider (or pg_dump) first.$nl"; fi
  if [ "$LOCAL" != true ]; then
    printf '%s' "-Updated: docker-compose.yml, Caddyfile.selfhosted, install.sh, lib/ and the statter command. .env keeps your settings; only STATTER_VERSION changes.$nl"
  fi
}

upgrade_screens() {
  local backup line
  UPG_FROM="$(env_get STATTER_VERSION)"
  TUI_TITLE="Upgrading Statter"
  tui_begin
  tui_capture_begin
  TUI_DIRTY=true
  TUI_STEP="Checking the system"
  tui_inst_draw "$(tui_step_line "${C_BLUE}${TUI_FRAMES[0]}${C_OFF}" "Checking the system" "")"
  check_tools
  check_docker
  if [ "$LOCAL" != true ] && [ "$VERSION" = latest ]; then
    TUI_STEP="Looking up the latest release"
    tui_fg "Looking up the latest release" "" resolve_version
    tui_step_done "Latest release: $VERSION" ""
  fi
  if [ "$LOCAL" = true ]; then line="Rebuild and restart?"; else line="Upgrade from ${UPG_FROM:-?} to $VERSION?"; fi
  tui_choose "$(upgrade_info "$VERSION")" "$line" 0 -- \
    "Upgrade" "Back up, $([ "$LOCAL" = true ] && printf 'build the images' || printf 'download the release, pull the images'), restart the services." \
    "Cancel" "Nothing is changed."
  if [ "$TUI_CHOICE" -ne 0 ]; then tui_quit "Nothing was changed: Statter stays at ${UPG_FROM:-its current version}."; fi

  if [ "$LOCAL" != true ]; then
    tui_fg "Downloading release" "Release $VERSION downloaded and verified" stage_release
  fi
  TUI_STEP="Backing up the database"
  if [ -z "$(env_get DATABASE_URL)" ]; then
    TUI_YES_DESC="pg_dump into $(tui_tilde "$DIR")/backup-<date>.dump (recommended)."
    TUI_NO_DESC="Upgrade without a backup."
  fi
  backup_database
  TUI_YES_DESC=""; TUI_NO_DESC=""
  backup="$(sed -n 's/^Backup written: \([^ ]*\).*/\1/p' "$TUI_LOG" 2>/dev/null | tail -n 1)"
  if [ -z "$backup" ]; then tui_step_done "No database backup made" "" warn; fi

  if [ "$LOCAL" = true ]; then
    tui_build_images || die "building the images failed; see the log"
  else
    upgrade_screens_files
  fi
  tui_job "Restarting services" "Services restarted" up dc up -d --no-build || up_failed "$(upgrade_rollback_hint)"
  tui_wait_ready || WAIT_FAILED=true
  upgrade_screens_result "$backup"
}

# The files of the staged release in place, then the new images (not with --local).
upgrade_screens_files() {
  TUI_STEP="Updating the files"
  place_release
  link_cli
  statter_env_set "$ENV_FILE" STATTER_VERSION "$VERSION"
  [ -n "$(env_get STATTER_IMAGE_PREFIX)" ] || statter_env_set "$ENV_FILE" STATTER_IMAGE_PREFIX "$IMAGE_PREFIX"
  UPG_FILES="docker-compose.yml, Caddyfile.selfhosted, install.sh, lib/, the statter command"
  tui_step_done "Files updated; STATTER_VERSION=$VERSION" ""
  UPG_MISSING="$(statter_missing_keys "$TEMPLATE" "$ENV_FILE" | tr '\n' ' ' | sed 's/ *$//')"
  if [ -n "$UPG_MISSING" ]; then
    say "New settings in the template that your .env does not have yet (defaults apply): $UPG_MISSING"
  fi
  TUI_STEP="Checking the compose file"
  dc config -q || die "the new compose file or .env is invalid. $(upgrade_rollback_hint)"
  tui_pull_images
}

upgrade_screens_result() { # <backup file or "">
  local backup="$1"
  tui_block_reset
  tui_block_add ""
  if [ "$WAIT_FAILED" = true ]; then
    tui_block_add "${C_BOLD}${C_YELLOW}Statter $([ "$LOCAL" = true ] && printf 'was rebuilt' || printf '%s was started' "$VERSION"), but not every service is healthy yet.${C_OFF}"
    tui_block_add "${C_DIM}$(tui_fit "$TUI_W" "Logs: $(tui_dc_short) logs -f api")${C_OFF}"
  elif [ "$LOCAL" = true ]; then
    tui_block_add "${C_BOLD}${C_GREEN}Statter was rebuilt from the clone and restarted.${C_OFF}"
  else
    tui_block_add "${C_BOLD}${C_GREEN}Statter was upgraded to $VERSION${C_OFF}"
    tui_block_add "${UPG_FROM:-?} $( tui_utf8 && printf '→' || printf -- '->' ) $VERSION"
  fi
  if [ -n "$UPG_FILES" ]; then tui_block_wrap "$C_DIM" "Updated: $UPG_FILES"; fi
  if [ -n "$backup" ]; then tui_block_wrap "$C_DIM" "Backup: $(tui_tilde "$backup")"; fi
  if [ -f "$DIR/docker-compose.yml.bak" ] && grep -q '^WARNING: docker-compose.yml changed' "$TUI_LOG" 2>/dev/null; then
    tui_block_wrap "$C_YELLOW" "! docker-compose.yml changed: edits of your own are in docker-compose.yml.bak"
  fi
  if [ -n "$UPG_MISSING" ]; then tui_block_wrap "$C_YELLOW" "! New settings with defaults: $UPG_MISSING (statter config set changes them)"; fi
  tui_block_add ""
  tui_block_add "${C_DIM}Hit Enter or Return.${C_OFF}"
  tui_done_wait
  if [ "$LOCAL" = true ]; then say "Rebuilt and restarted from $REPO_ROOT."; else say "Upgraded ${UPG_FROM:-?} -> $VERSION."; fi
  if [ -n "$backup" ]; then say "Database backup: $backup (keep it with .env)"; fi
}

cmd_upgrade() {
  local missing current
  require_installation
  tty_open || true
  if tui_terminal_ok; then upgrade_screens; return 0; fi
  check_tools
  check_docker
  if [ "$LOCAL" = true ]; then
    backup_database
    if [ "$DRY_RUN" = true ]; then plan "docker compose up -d --build"; return 0; fi
    dc up -d --build || die "docker compose up failed"
    wait_ready || true
    dc ps
    return 0
  fi

  current="$(env_get STATTER_VERSION)"
  resolve_version
  if [ "$DRY_RUN" = true ]; then
    plan "back up the database, download release $VERSION (current: ${current:-unknown}), verify, place the files"
    plan "set STATTER_VERSION, docker compose pull, up -d --no-build, wait, ps"
    return 0
  fi
  stage_release
  backup_database
  place_release
  link_cli
  statter_env_set "$ENV_FILE" STATTER_VERSION "$VERSION"
  [ -n "$(env_get STATTER_IMAGE_PREFIX)" ] || statter_env_set "$ENV_FILE" STATTER_IMAGE_PREFIX "$IMAGE_PREFIX"
  missing="$(statter_missing_keys "$TEMPLATE" "$ENV_FILE" | tr '\n' ' ')"
  if [ -n "${missing// /}" ]; then
    say "New settings in the template that your .env does not have yet (defaults apply): $missing"
  fi
  dc config -q || die "the new compose file or .env is invalid"
  check_image_arch
  dc pull || die "could not pull the images for $VERSION. Check that the release publishes images for linux/$(image_arch) (this server's architecture)."
  dc up -d --no-build || die "docker compose up failed; see: $(dc_hint) logs"
  wait_ready || warn "check the logs: $(dc_hint) logs -f api"
  dc ps
  say "Upgraded ${current:-?} -> $VERSION."
}
