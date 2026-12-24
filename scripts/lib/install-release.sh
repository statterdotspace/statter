#!/usr/bin/env bash
# shellcheck disable=SC2034 # the modules share their globals (install-core.sh): shellcheck sees one file
# Source it, do not run it: install.sh loads it (see STATTER_INSTALL_LIBS in selfhosted-common.sh).
# The release: its version, the download into WORK_DIR, the checksums, the placement and the
# `statter` link.

resolve_version() {
  [ "$LOCAL" = true ] && return 0
  [ "$VERSION" = latest ] || return 0
  if [ "$DRY_RUN" = true ]; then
    plan "resolve 'latest' from https://github.com/${STATTER_REPO}/releases/latest"
    return 0
  fi
  VERSION="$(boot_latest_version)" || exit 1
  say "Latest release: $VERSION"
}

asset_url() { printf '%s/v%s/%s' "$STATTER_RELEASE_BASE" "$VERSION" "$1"; }

# Downloads every asset of the release into $WORK_DIR/release and checks it against SHA256SUMS
# (boot_verify of install.sh). Nothing leaves that directory here.
stage_release() {
  local asset stage assets
  make_work_dir
  stage="$WORK_DIR/release"
  mkdir -p "$stage"
  assets="$(statter_release_assets)"
  say "Downloading Statter $VERSION from $STATTER_RELEASE_BASE ..."
  for asset in SHA256SUMS $assets; do
    fetch "$(asset_url "$asset")" "$stage/$asset" || die "could not download $(asset_url "$asset")"
  done
  # shellcheck disable=SC2086
  boot_verify "$stage" $assets
  say "Checksums verified."

  grep -q '^services:' "$stage/docker-compose.selfhosted.yml" || die "docker-compose.selfhosted.yml looks wrong"
  for asset in $assets; do
    case "$asset" in *.sh) bash -n "$stage/$asset" || die "$asset does not parse" ;; esac
  done
}

# The top-level files into $DIR, the modules into $DIR/lib.
place_release() {
  local stage="$WORK_DIR/release" file
  mkdir -p "$DIR/lib"
  if [ -f "$DIR/docker-compose.yml" ] && ! cmp -s "$stage/docker-compose.selfhosted.yml" "$DIR/docker-compose.yml"; then
    cp -p "$DIR/docker-compose.yml" "$DIR/docker-compose.yml.bak"
    warn "docker-compose.yml changed; the previous one is saved as docker-compose.yml.bak"
  fi
  cp "$stage/docker-compose.selfhosted.yml" "$DIR/docker-compose.yml.new" && mv -f "$DIR/docker-compose.yml.new" "$DIR/docker-compose.yml"
  cp "$stage/Caddyfile.selfhosted" "$DIR/Caddyfile.selfhosted.new" && mv -f "$DIR/Caddyfile.selfhosted.new" "$DIR/Caddyfile.selfhosted"
  cp "$stage/env.selfhosted.example" "$DIR/.env.selfhosted.example"
  cp "$stage/selfhosted-init.sh" "$DIR/selfhosted-init.sh"
  # Through a new file and mv: this very script may be the one being replaced, and bash reads it lazily.
  cp "$stage/install.sh" "$DIR/install.sh.new" && mv -f "$DIR/install.sh.new" "$DIR/install.sh"
  cp "$stage/statter.sh" "$DIR/statter.sh.new" && mv -f "$DIR/statter.sh.new" "$DIR/statter.sh"
  chmod 755 "$DIR/selfhosted-init.sh" "$DIR/install.sh" "$DIR/statter.sh"
  for file in docker-compose.yml Caddyfile.selfhosted .env.selfhosted.example; do
    chmod 644 "$DIR/$file"
  done
  # Sourced as a whole when a command starts, so a plain copy is safe here.
  for file in $(statter_lib_assets); do
    cp "$stage/$file" "$DIR/lib/$file"
    chmod 644 "$DIR/lib/$file"
  done
}

# The command is a symlink to the installed script. Only an existing symlink is replaced.
link_cli() {
  local bin="${STATTER_BIN_DIR:-/usr/local/bin}" target="$DIR/statter.sh" link
  CLI_HINT="$target"
  link="$bin/statter"
  if [ -d "$bin" ] && [ -w "$bin" ]; then
    if { [ -e "$link" ] || [ -L "$link" ]; } && [ ! -L "$link" ]; then
      warn "$link exists and is not a symlink; left alone. Run Statter's command as $target"
      return 0
    fi
    if ln -sf "$target" "$link"; then
      CLI_HINT="statter"
      say "Linked the 'statter' command: $link -> $target"
    fi
  else
    say "To get the 'statter' command on your PATH:  sudo ln -sf $target $bin/statter   (or run $target directly)"
  fi
}
