#!/usr/bin/env bash
# Source it, do not run it. uninstall: containers and networks go, data stays unless asked.
# Written for bash 3.2+ (macOS) and does not rely on the caller's `set -e`.

help_uninstall() {
  cat <<'EOF'
Usage: statter uninstall [--purge-data] [--purge-images] [--yes] [--dry-run] [--dir <path>]

Removes the containers and the network of this installation (docker compose down, WITHOUT -v)
and the 'statter' command link when it points at this installation. The data volumes, .env, the
backups and the installation directory stay: installing again into the same directory (or
'statter start' after putting the link back) continues with the same data.

  --purge-data     ALSO DELETE THE DATA VOLUMES (database, Redis, certificates): every monitor,
                   check and user is gone. Offers 'statter backup' first, then asks you to type the
                   project name or DELETE; without a terminal it needs --yes as well
  --purge-images   also delete the statter-* images of this installation, except those other
                   containers still use (statter-*:local is shared by every local build)
  --yes            do not ask (for --purge-data it is the required confirmation)
  --dry-run        only list what would be removed

The installation directory is never deleted; remove it yourself when you no longer need .env and
the backups in it.
EOF
}

un_volumes() { # <project>
  docker volume ls -q --filter "label=com.docker.compose.project=$1" 2>/dev/null | sort || true
}

un_images() {
  dc config --images 2>/dev/null | grep -E '(^|/)statter-(api|web|worker|scheduler|status):' | sort -u || true
}

# The `statter` link, when it resolves to the statter.sh of this installation.
un_link() {
  local link="${STATTER_BIN_DIR:-/usr/local/bin}/statter" t dir
  [ -L "$link" ] || return 1
  t="$(readlink "$link")"
  case "$t" in /*) ;; *) t="$(dirname "$link")/$t" ;; esac
  dir="$(cd -P "$(dirname "$t")" 2>/dev/null && pwd)" || return 1
  case "$dir/$(basename "$t")" in
    "$(cd -P "$HOME_DIR" && pwd)/statter.sh" | "$(cd -P "$HOME_DIR" && pwd)/scripts/statter.sh") printf '%s' "$link"; return 0 ;;
  esac
  return 1
}

un_self() {
  if [ "$MODE" = clone ]; then printf '%s/scripts/statter.sh' "$HOME_DIR"; else printf '%s/statter.sh' "$HOME_DIR"; fi
}

un_confirm_purge() { # <project> <volumes>
  printf '\nThese volumes of %s are DELETED, ALL DATA IN THEM IS LOST (monitors, checks, users, settings):\n' "$1" >&2
  printf '%s\n' "$2" | sed 's/^/  /' >&2
  if tty_open; then
    ask "Type the project name ($1) or DELETE to delete them, anything else stops:"
    case "$REPLY_VALUE" in "$1" | DELETE) return 0 ;; esac
    die "stopped: nothing was removed"
  fi
  [ "$ASSUME_YES" = true ] || die "stopped: nothing was removed. Without a terminal --purge-data needs --yes as well"
}

cmd_uninstall() {
  local purge=false images=false project vols imgs link left
  CLI_CONTEXT="statter uninstall"
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
    case "$1" in
      --purge-data) purge=true ;;
      --purge-images) images=true ;;
      -*) usage_error "unknown option: $1" ;;
      *) usage_error "unexpected argument: $1" ;;
    esac
    shift
  done
  if [ "$WANT_HELP" = true ]; then help_uninstall; exit 0; fi
  cli_require_home
  cli_need_docker
  project="$(statter_compose_project "$COMPOSE_FILE")"
  vols="$(un_volumes "$project")"
  imgs=""
  [ "$images" != true ] || imgs="$(un_images)"
  link="$(un_link || true)"

  if [ "$DRY_RUN" = true ]; then un_plan "$project" "$purge" "$vols" "$imgs" "$link"; return 0; fi

  if [ "$purge" = true ]; then
    if [ -n "$vols" ]; then
      if [ "$(env_get DATABASE_URL)" = "" ] && tty_open; then
        if bk_ask_yes "Make a backup of the database first (statter backup)?"; then
          ( cmd_backup ) || die "the backup failed; nothing was removed"
        fi
      fi
      un_confirm_purge "$project" "$vols"
    else
      say "No volumes of $project found."
    fi
  elif tty_open; then
    cli_confirm "Remove the containers and the network of $project (the data volumes stay)?" || die "stopped: nothing was removed"
  elif [ "$ASSUME_YES" != true ]; then
    die "stopped: nothing was removed. Without a terminal pass --yes"
  fi

  say "Removing the containers and the network of $project ..."
  if [ "$purge" = true ]; then
    dc down -v --remove-orphans || die "'down -v' failed"
    left="$(un_volumes "$project")"
    if [ -n "$left" ]; then
      # Volumes of a profile that is off are not in the compose model: deleted by name.
      printf '%s\n' "$left" | while IFS= read -r v; do docker volume rm "$v" >/dev/null || warn "could not delete the volume $v"; done
    fi
  else
    dc down --remove-orphans || die "'down' failed"
  fi
  [ -z "$imgs" ] || un_remove_images "$imgs"
  if [ -n "$link" ]; then
    rm -f "$link" && say "Removed the link $link" || warn "could not remove $link (try with sudo)"
  fi
  un_summary "$project" "$purge" "$link"
}

un_plan() { # <project> <purge> <volumes> <images> <link>
  plan "$(cli_dc_hint) down --remove-orphans   (containers and network of $1)"
  if [ "$2" = true ]; then
    plan "then delete the volumes (down -v): $(printf '%s' "${3:-none}" | tr '\n' ' ')"
  else
    plan "volumes stay: $(printf '%s' "${3:-none}" | tr '\n' ' ')"
  fi
  [ -z "$4" ] || plan "delete the images: $(printf '%s' "$4" | tr '\n' ' ')"
  [ -z "$5" ] || plan "remove the link $5"
  plan "kept: $HOME_DIR (.env, backups)"
}

# Our containers are gone, so one that still uses an image belongs to another installation
# (statter-*:local is shared by every local build).
un_remove_images() { # <images, one per line>
  printf '%s\n' "$1" | while IFS= read -r i; do
    if [ -n "$(docker ps -aq --filter "ancestor=$i" 2>/dev/null)" ]; then say "Kept the image $i: other containers use it"; continue; fi
    docker image rm "$i" >/dev/null 2>&1 && say "Deleted the image $i" || warn "could not delete the image $i"
  done
}

un_summary() { # <project> <purge> <link>
  local left
  say ""
  say "Statter is uninstalled: containers and network of $1 are gone."
  left="$(un_volumes "$1")"
  if [ -n "$left" ]; then
    say "Kept the data volumes:"
    printf '%s\n' "$left" | sed 's/^/  /'
    say "  delete them (ALL DATA IS LOST):  docker volume rm $(printf '%s' "$left" | tr '\n' ' ')"
  elif [ "$2" = true ]; then
    say "The data volumes were deleted."
  fi
  if [ -n "$(env_get DATABASE_URL)" ]; then say "The external database and Redis were not touched."; fi
  say "Kept: $HOME_DIR (.env with the encryption keys, backups/). Remove it yourself:  rm -rf $HOME_DIR"
  say "Bring it back with the kept data and .env:  $(un_self) start"
  [ -z "$3" ] || say "  and the command link:  ln -s $(un_self) $3"
  return 0
}
