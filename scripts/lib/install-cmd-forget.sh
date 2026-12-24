#!/usr/bin/env bash
# shellcheck disable=SC2034 # the modules share their globals (install-core.sh): shellcheck sees one file
# Source it, do not run it: install.sh loads it (see STATTER_INSTALL_LIBS in selfhosted-common.sh).
# forget-admin-password: removes BOOTSTRAP_ADMIN_PASSWORD once the administrator exists.

cmd_forget_admin_password() {
  require_installation
  tty_open || true
  if [ -z "$(env_get BOOTSTRAP_ADMIN_PASSWORD)" ]; then
    say "BOOTSTRAP_ADMIN_PASSWORD is not set in $ENV_FILE; nothing to do."
    return 0
  fi
  if [ "$DRY_RUN" = true ]; then
    plan "check with the api CLI (list-admins) that the account $(env_get BOOTSTRAP_ADMIN_EMAIL) exists, then remove BOOTSTRAP_ADMIN_PASSWORD from $ENV_FILE (BOOTSTRAP_ADMIN_EMAIL stays) and run: docker compose up -d api"
    return 0
  fi
  if [ "$ASSUME_YES" != true ] && tui_terminal_ok; then forget_screens; return 0; fi
  forget_plain
}

# admin_lookup <email>: does the bootstrap administrator exist? Asks the api CLI (list-admins, as
# `statter admin list`) against the database; nothing secret goes in or out. ADMIN_STATE: found,
# missing or unknown (ADMIN_WHY says why); ADMIN_OTHERS: the administrators there are.
ADMIN_STATE=""
ADMIN_WHY=""
ADMIN_OTHERS=""
admin_lookup() {
  local out rc=0 err
  ADMIN_STATE=unknown; ADMIN_WHY=""; ADMIN_OTHERS=""
  if [ -z "$1" ]; then ADMIN_WHY="BOOTSTRAP_ADMIN_EMAIL is not set in .env"; return 0; fi
  if ! docker_enabled; then ADMIN_WHY="docker is skipped (STATTER_SKIP_DOCKER=1)"; return 0; fi
  if ! cli_docker_ok; then ADMIN_WHY="Docker with the compose plugin is not available here"; return 0; fi
  make_work_dir
  out="$(api_cli list-admins </dev/null 2>"$WORK_DIR/admins.err")" || rc=$?
  if [ "$rc" -ne 0 ]; then
    err="$(grep -v '^[[:space:]]*$' "$WORK_DIR/admins.err" 2>/dev/null | tail -n 1 | redact_secrets | tui_humanize || true)"
    ADMIN_WHY="the api could not list the administrators (${err:-$(cli_api_explain "$rc")}); is the database running?"
    rm -f "$WORK_DIR/admins.err"
    return 0
  fi
  rm -f "$WORK_DIR/admins.err"
  ADMIN_OTHERS="$(printf '%s\n' "$out" | awk -F'\t' 'NF >= 2 && $1 ~ /@/ {print $1}' | tr '\n' ' ' | sed 's/ *$//')"
  if printf '%s\n' "$out" | awk -F'\t' '{print tolower($1)}' | grep -qxF "$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')"; then
    ADMIN_STATE=found
  else
    ADMIN_STATE=missing
  fi
  return 0
}

# What removing the password means for each state (TUI_INFO lines; also the plain text).
forget_info() { # <email>
  local nl=$'\n'
  printf '%s' "#Remove the first administrator's password from .env?$nl${nl}BOOTSTRAP_ADMIN_PASSWORD was generated at install time so that the api could create the first administrator, $1. Once that account exists the password is not needed, and it should not stay in a file on disk.$nl$nl"
  case "$ADMIN_STATE" in
    found) printf '%s' "+Account $1 exists (administrator).$nl" ;;
    missing)
      printf '%s' "!No account $1 yet. The api creates it from this password when it starts on an empty database. Removed now, nobody can sign in with it: sign in first at $(app_url).$nl"
      if [ -n "$ADMIN_OTHERS" ]; then printf '%s' "-Administrators there are: $ADMIN_OTHERS$nl"; fi
      ;;
    *) printf '%s' "!Could not check whether the account exists: $ADMIN_WHY.$nl-Remove the password only if you have signed in as $1.$nl" ;;
  esac
  printf '%s' "$nl-Then the api is recreated without it (a few seconds of downtime); BOOTSTRAP_ADMIN_EMAIL stays.$nl"
}

forget_hint_back() { # what to do when the password went and the account did not exist
  printf 'If the account did not exist: put a new BOOTSTRAP_ADMIN_PASSWORD (12+ characters) into %s and run %s up -d api while the database has no users.' "$ENV_FILE" "$(dc_hint)"
}

forget_remove() {
  statter_env_unset "$ENV_FILE" BOOTSTRAP_ADMIN_PASSWORD
  say "Removed BOOTSTRAP_ADMIN_PASSWORD from $ENV_FILE."
}

forget_plain() {
  local email
  email="$(env_get BOOTSTRAP_ADMIN_EMAIL)"
  if [ "$ASSUME_YES" = true ]; then
    warn "--yes: removing BOOTSTRAP_ADMIN_PASSWORD without checking that the account ${email:-of the first administrator} exists. $(forget_hint_back)"
  else
    say "Checking that the administrator account ${email:-?} exists ..."
    admin_lookup "$email"
    case "$ADMIN_STATE" in
      found)
        say "Account $email exists (administrator)."
        if [ "$TTY_OK" = true ] && ! ask_yes_no "Remove BOOTSTRAP_ADMIN_PASSWORD from .env now? [Y/n]" y; then die "stopped: nothing was changed"; fi
        ;;
      missing)
        say "No account $email yet: the api creates it from BOOTSTRAP_ADMIN_PASSWORD when it starts on an empty database.${ADMIN_OTHERS:+ Administrators there are: $ADMIN_OTHERS.}"
        if [ "$TTY_OK" != true ]; then
          die "the administrator account $email does not exist yet, so its password stays in .env: sign in first at $(app_url), then run this again (or pass --yes to remove it anyway)"
        fi
        ask_yes_no "Remove the password anyway? Nobody could sign in with it then. [y/N]" n || die "kept the password: sign in first at $(app_url), then run this again"
        ;;
      *)
        warn "could not check whether the account $email exists: $ADMIN_WHY"
        if [ "$TTY_OK" != true ]; then
          die "the password stays in .env: it is only removed once the account is known to exist. Run this on a terminal, or pass --yes if you are sure you have signed in as $email"
        fi
        ask_yes_no "Have you signed in as $email already? The password is only needed until the account exists. [y/N]" n || die "sign in first, then run this again"
        ;;
    esac
  fi
  forget_remove
  dc up -d api || die "could not restart the api"
  say "The api was recreated without the password. A one-line warning about BOOTSTRAP_ADMIN_* in its log is expected; remove BOOTSTRAP_ADMIN_EMAIL too if you like."
}

forget_screens() {
  local email def=1
  email="$(env_get BOOTSTRAP_ADMIN_EMAIL)"
  TUI_TITLE="Forget the administrator password"
  tui_begin
  tui_capture_begin
  TUI_DIRTY=true
  TUI_STEP="Checking the administrator account"
  tui_fg "Checking the administrator account" "" admin_lookup "$email"
  case "$ADMIN_STATE" in
    found) tui_step_done "Account $email exists" ""; def=0 ;;
    missing) tui_step_done "No account $email yet" "" warn ;;
    *) tui_step_done "Could not check the account" "" warn ;;
  esac
  tui_choose "$(forget_info "$email")" "Remove BOOTSTRAP_ADMIN_PASSWORD now?" "$def" -- \
    "Remove the password" "Delete it from .env and recreate the api." \
    "Not yet" "Change nothing; run this again after signing in."
  if [ "$TUI_CHOICE" -ne 0 ]; then
    tui_quit "Nothing was changed: BOOTSTRAP_ADMIN_PASSWORD stays in $ENV_FILE. Sign in as $email first, then run this again."
  fi
  TUI_STEP="Removing the password"
  if [ "$ADMIN_STATE" != found ]; then warn "removed BOOTSTRAP_ADMIN_PASSWORD although the account $email was not confirmed. $(forget_hint_back)"; fi
  forget_remove
  tui_step_done "Removed BOOTSTRAP_ADMIN_PASSWORD from .env" ""
  tui_job "Restarting the api" "api recreated without the password" up dc up -d api || up_failed
  tui_wait_ready || WAIT_FAILED=true
  tui_block_reset
  tui_block_add ""
  if [ "$WAIT_FAILED" = true ]; then
    tui_block_add "${C_BOLD}${C_YELLOW}The password is gone, but not every service is healthy yet.${C_OFF}"
  else
    tui_block_add "${C_BOLD}${C_GREEN}The administrator password is no longer in .env.${C_OFF}"
  fi
  tui_block_add "${C_DIM}BOOTSTRAP_ADMIN_EMAIL stays; a line about it in the api log is expected.${C_OFF}"
  tui_block_add "${C_DIM}Forgot the password later? statter admin reset-password $email${C_OFF}"
  tui_block_add ""
  tui_block_add "${C_DIM}Hit Enter or Return.${C_OFF}"
  tui_done_wait
  say "Removed BOOTSTRAP_ADMIN_PASSWORD from $ENV_FILE; the api was recreated without it."
}
