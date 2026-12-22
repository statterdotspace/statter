#!/usr/bin/env bash
# Source it, do not run it.

help_admin() {
  cat <<'EOF'
Usage: statter admin <list|reset-password> [options]

  list                            administrators: email, role, verified
  reset-password <email> [--password-stdin]
        sets a new password for that user. Without --password-stdin one is generated and shown
        once, in a frame. With it, the password is the first line of stdin.

Options: --dry-run, --dir <path>

Active sessions stay valid until their tokens expire.
Example:
  statter admin reset-password you@example.com
EOF
}

admin_print_password_box() { # <email> <password>
  cat <<EOF

  ┌──────────────────────────────────────────────────────────────────────┐
  │  NEW PASSWORD — SAVE THIS NOW, IT WILL NOT BE SHOWN AGAIN            │
  │                                                                      │
  │    email:     $1
  │    password:  $2
  │                                                                      │
  │  Change it after signing in (Settings → Profile).                    │
  └──────────────────────────────────────────────────────────────────────┘

EOF
}

cmd_admin() {
  local sub="" pw_stdin=false email pw="" out rc=0 line
  CLI_CONTEXT="statter admin"
  POS=()
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
    case "$1" in
      --password-stdin) pw_stdin=true ;;
      --password) usage_error "--password is not accepted: a secret on the command line shows up in the process list. Use --password-stdin" ;;
      -*) usage_error "unknown option: $1" ;;
      *) if [ -z "$sub" ]; then sub="$1"; else POS+=("$1"); fi ;;
    esac
    shift
  done
  if [ "$WANT_HELP" = true ]; then help_admin; exit 0; fi
  [ -n "$sub" ] || usage_error "admin needs list or reset-password"
  case "$sub" in list | reset-password) ;; *) usage_error "unknown admin command: $sub" ;; esac

  if [ "$sub" = list ]; then
    [ ${#POS[@]} -eq 0 ] || usage_error "admin list takes no arguments"
    cli_require_home
    cli_need_docker
    api_cli list-admins </dev/null || exit $?
    return 0
  fi

  [ ${#POS[@]} -eq 1 ] || usage_error "admin reset-password needs one email"
  email="${POS[0]}"
  statter_valid_email "$email" || usage_error "'$email' is not a valid email address"
  cli_require_home
  if [ "$pw_stdin" = true ]; then
    cli_read_stdin_line || usage_error "--password-stdin: nothing was read from stdin"
    pw="$STDIN_VALUE"
  fi
  if [ "$DRY_RUN" = true ]; then
    plan "would reset the password of $email ($([ "$pw_stdin" = true ] && echo 'the given one' || echo 'a generated one, shown once'))"
    return 0
  fi
  cli_need_docker

  if [ "$pw_stdin" = true ]; then
    out="$(printf '%s\n' "$pw" | api_cli reset-admin-password --email "$email" --password-stdin)" || rc=$?
  else
    out="$(api_cli reset-admin-password --email "$email" </dev/null)" || rc=$?
  fi
  if [ "$rc" -ne 0 ]; then
    case "$rc" in
      4) printf 'ERROR: no user with the email %s\n' "$email" >&2 ;;
      *) printf 'ERROR: password reset %s\n' "$(cli_api_explain "$rc")" >&2 ;;
    esac
    exit "$rc"
  fi

  pw=""
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      PASSWORD=*) pw="${line#PASSWORD=}" ;;
      *) printf '%s\n' "$line" ;;
    esac
  done <<<"$out"
  say "The password of $email was reset. Sessions that are already signed in stay valid until they expire."
  if [ -n "$pw" ]; then
    admin_print_password_box "$email" "$pw"
    say "(Shown once. If this output is logged or recorded, change the password after signing in.)"
  fi
  return 0
}
