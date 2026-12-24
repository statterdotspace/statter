#!/usr/bin/env bash
# start, stop, restart, logs and uninstall.
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

# A terminal that cannot be opened, whatever runs the tests.
no_tty() { EXTRA_ENV+=(STATTER_TTY="$SB/no-tty"); }

t_help_lists_the_operation_commands() {
  local c
  st help
  for c in start stop restart logs backup restore uninstall; do assert_contains "$OUT" "$c"; done
  for c in start stop restart logs backup restore uninstall; do
    st "$c" --help
    assert_rc 0 "$c --help"
    assert_contains "$OUT" "Usage: statter $c" "$c --help"
    st help "$c"
    assert_rc 0 "help $c"
  done
}

t_start_brings_the_stack_up_without_building_and_waits() {
  st start
  assert_rc 0
  assert_log "up -d --no-build\$"
  assert_contains "$OUT" "Waiting for the services to become healthy"
  assert_contains "$OUT" "All services are up."
  st start api worker
  assert_rc 0
  assert_log "up -d --no-build api worker\$"
}

t_start_reports_a_service_that_does_not_become_healthy() {
  stub_out inspect starting
  st start api
  assert_rc 1
  assert_contains "$ERR" "still not healthy after 0s: api"
  assert_contains "$ERR" "statter logs api --tail 100"
}

t_unknown_service_is_a_usage_error() {
  st start apii
  assert_rc 2
  assert_contains "$ERR" "unknown service: apii"
  assert_contains "$ERR" "services: database redis api"
  assert_no_log " up "
  st logs nope
  assert_rc 2
  assert_no_log " logs "
}

t_services_follow_the_compose_profiles() {
  # An external database: compose lists no database service, so it cannot be named.
  printf '%s\n' redis api scheduler worker web status caddy >"$STUB_DIR/out.config-services"
  st stop database
  assert_rc 2
  assert_contains "$ERR" "unknown service: database"
  assert_log "config --services"
}

t_stop_keeps_containers_and_volumes() {
  st stop
  assert_rc 0
  assert_log " stop\$"
  assert_no_log " down"
  assert_contains "$OUT" "data volumes are kept"
  st stop worker
  assert_log " stop worker\$"
}

t_restart_recreates_so_env_changes_apply() {
  st restart api
  assert_rc 0
  assert_log "up -d --no-build --force-recreate --no-deps api\$"
  assert_no_log " restart"
  st restart
  assert_log "up -d --no-build --force-recreate\$"
  assert_contains "$OUT" "All services are up."
}

t_operations_dry_run_touch_nothing() {
  local c
  for c in start stop restart; do
    st "$c" api --dry-run
    assert_rc 0 "$c --dry-run"
    assert_contains "$OUT" "[dry-run]"
  done
  st logs api --dry-run
  assert_contains "$OUT" "logs --tail 100 api"
  assert_no_log " up | stop | logs "
}

t_logs_options() {
  st logs api --tail 50 --since 10m -f
  assert_rc 0
  assert_log "logs --tail 50 --since 10m --follow api\$"
  st logs --tail all scheduler worker
  assert_log "logs --tail all scheduler worker\$"
  st logs --tail lots
  assert_rc 2
  st logs --since '$(id)'
  assert_rc 2
}

t_logs_without_a_name_shows_everything_without_a_terminal() {
  no_tty
  st logs
  assert_rc 0
  assert_log "logs --tail 100\$"
}

t_logs_without_a_name_asks_on_a_terminal() {
  with_tty "worker"
  st logs
  assert_rc 0
  assert_contains "$ERR" "Services: database redis api"
  assert_log "logs --tail 100 worker\$"
  with_tty ""
  st logs
  assert_log "logs --tail 100\$"
}

t_logs_never_print_env() {
  st logs api
  assert_not_contains "$OUT" "$(env_value JWT_SECRET)"
  assert_not_contains "$OUT$ERR" "$(env_value POSTGRES_PASSWORD)"
}

# ---- uninstall ---------------------------------------------------------------------------------

volumes_of_the_project() {
  printf '%s\n' statter-selfhosted_postgres_data statter-selfhosted_redis_data statter-selfhosted_caddy_data statter-selfhosted_caddy_config >"$STUB_DIR/volumes"
}

t_uninstall_asks_and_removes_nothing_by_default() {
  volumes_of_the_project
  no_tty
  st uninstall
  assert_rc 1
  assert_contains "$ERR" "nothing was removed"
  assert_no_log " down"
  with_tty "n"
  st uninstall
  assert_rc 1
  assert_no_log " down"
}

t_uninstall_keeps_volumes_env_and_the_directory() {
  volumes_of_the_project
  ln -s "$STATTER_HOME/statter.sh" "$STATTER_BIN_DIR/statter"
  st uninstall --yes
  assert_rc 0
  assert_log "down --remove-orphans\$"
  assert_no_log "down -v"
  assert_no_log "volume rm"
  assert_file_missing "$STATTER_BIN_DIR/statter" "the link to this installation is removed"
  assert_file_exists "$ENV_F"
  assert_eq 4 "$(grep -c . "$STUB_DIR/volumes")" "volumes stay"
  assert_contains "$OUT" "Kept the data volumes:"
  assert_contains "$OUT" "statter-selfhosted_postgres_data"
  assert_contains "$OUT" "rm -rf $STATTER_HOME"
  assert_contains "$OUT" "$STATTER_HOME/statter.sh start"
}

t_uninstall_leaves_a_link_to_another_installation() {
  mkdir -p "$SB/other"
  : >"$SB/other/statter.sh"
  ln -s "$SB/other/statter.sh" "$STATTER_BIN_DIR/statter"
  st uninstall --yes
  assert_rc 0
  [ -L "$STATTER_BIN_DIR/statter" ] || fail "a link to another installation was removed"
}

t_purge_data_needs_its_own_confirmation() {
  volumes_of_the_project
  no_tty
  st uninstall --purge-data
  assert_rc 1
  assert_contains "$ERR" "ALL DATA IN THEM IS LOST"
  assert_contains "$ERR" "statter-selfhosted_postgres_data"
  assert_contains "$ERR" "--purge-data needs --yes"
  assert_no_log " down"
}

t_purge_data_with_yes_deletes_the_volumes() {
  volumes_of_the_project
  st uninstall --purge-data --yes
  assert_rc 0
  assert_log "down -v --remove-orphans\$"
}

t_purge_data_on_a_terminal_offers_a_backup_and_wants_the_name() {
  volumes_of_the_project
  # No backup; a wrong word stops.
  with_tty "n" "yes"
  st uninstall --purge-data
  assert_rc 1
  assert_no_log " down"
  # A backup first (Enter = Yes; .env: n), then DELETE.
  with_tty "" "n" "DELETE"
  st uninstall --purge-data
  assert_rc 0
  assert_log "statter-op-dump"
  assert_log "down -v --remove-orphans\$"
  [ -n "$(find "$STATTER_HOME/backups" -maxdepth 1 -name 'statter-*')" ] || fail "the offered backup was not made"
  # The project name works as well.
  with_tty "n" "statter-selfhosted"
  st uninstall --purge-data
  assert_rc 0
}

t_purge_images_only_removes_statter_images() {
  printf '%s\n' statter-api:local statter-web:local postgres:17-alpine >"$STUB_DIR/images"
  echo othercid >"$STUB_DIR/image-users.statter-web:local"
  st uninstall --yes --purge-images
  assert_rc 0
  assert_log "image rm statter-api:local"
  assert_no_log "image rm statter-web:local"
  assert_contains "$OUT" "Kept the image statter-web:local: other containers use it"
  assert_no_log "image rm postgres"
  assert_no_log "image rm caddy"
}

t_uninstall_dry_run_lists_and_removes_nothing() {
  volumes_of_the_project
  ln -s "$STATTER_HOME/statter.sh" "$STATTER_BIN_DIR/statter"
  st uninstall --purge-data --purge-images --dry-run
  assert_rc 0
  assert_contains "$OUT" "statter-selfhosted_postgres_data"
  assert_contains "$OUT" "remove the link $STATTER_BIN_DIR/statter"
  assert_no_log " down"
  assert_no_log "image rm"
  [ -L "$STATTER_BIN_DIR/statter" ] || fail "--dry-run removed the link"
}

run_tests
