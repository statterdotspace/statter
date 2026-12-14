#!/usr/bin/env bash
# Source it, do not run it.
# The SMTP password and the Resend key come from stdin, STATTER_SMTP_PASSWORD or a hidden prompt,
# never from an argument.

help_mail() {
  cat <<'EOF'
Usage: statter mail <setup|status|test> [options]

  setup            configure outgoing mail, check it and send a test message
  status           show the current mail settings (no secrets)
  test <email>     send a test message with the settings in use

setup options:
  --provider smtp|resend|log
  --from <email>             sender address (MAIL_FROM_EMAIL)
  --host <host>              SMTP server
  --port <n>                 SMTP port (default 587)
  --secure true|false        implicit TLS; default true for port 465, else false (STARTTLS)
  --user <name>              SMTP user
  --password-stdin           read the SMTP password from the first line of stdin
                             (or set STATTER_SMTP_PASSWORD); asked on a terminal otherwise
  --api-key-stdin            read the Resend API key from the first line of stdin
  --no-require-tls           write SMTP_REQUIRE_TLS=false (a server without TLS; not recommended)
  --test-to <email>          where the test message goes (default BOOTSTRAP_ADMIN_EMAIL)
  --skip-test                save and apply, but do not send a test message
  --keep-on-failure          keep the new settings when the test message fails
  --yes, --dry-run, --no-restart, --dir <path>

On a terminal, missing values are asked one by one, with the current ones as defaults. When the
test message fails, you are asked whether to keep the settings; without a terminal (or with --yes)
.env is restored from the backup and the api restarted, unless --keep-on-failure is given.

Examples:
  statter mail setup                                   # interactive
  printf '%s\n' "$PW" | statter mail setup --provider smtp --host smtp.example.com \
    --port 465 --user statter@example.com --from statter@example.com --password-stdin
  statter mail test you@example.com
EOF
}

# <var> <value from the flag> <current value> <prompt> <ask?>
mail_resolve() {
  local val="$2"
  if [ -z "$val" ]; then
    if [ "$5" = true ]; then cli_ask "$4" "$3"; val="$REPLY_VALUE"; else val="$3"; fi
  fi
  printf -v "$1" '%s' "$val"
}

mail_valid_port() { printf '%s' "$1" | grep -Eq '^[0-9]{1,5}$' && [ "$1" -ge 1 ] && [ "$1" -le 65535 ]; }

mail_status_from_env() {
  local driver from host port secure tls conf=false key
  driver="$(cli_env_get MAIL_DRIVER)"; driver="${driver:-log}"
  from="$(cli_env_get MAIL_FROM_EMAIL)"
  host="$(cli_env_get SMTP_HOST)"
  port="$(cli_env_get SMTP_PORT)"; port="${port:-587}"
  secure="$(cli_env_get SMTP_SECURE)"; secure="${secure:-false}"
  tls="$(cli_env_get SMTP_REQUIRE_TLS)"; tls="${tls:-true}"
  key="$(cli_env_get RESEND_API_KEY)"
  case "$driver" in
    smtp) [ -n "$host" ] && [ -n "$from" ] && conf=true ;;
    resend) [ -n "$key" ] && [ -n "$from" ] && conf=true ;;
  esac
  printf 'driver=%s\nfrom=%s\nsmtp_host=%s\nsmtp_port=%s\nsmtp_secure=%s\nsmtp_require_tls=%s\nconfigured=%s\n' \
    "$driver" "$from" "$host" "$port" "$secure" "$tls" "$conf"
}

# 0 sent, 3 the log driver, 1 anything else.
mail_send_test() { # <email>
  local out rc=0
  out="$(api_cli send-test-mail --to "$1" </dev/null 2>&1)" || rc=$?
  case "$rc" in
    0) say "Test message: sent to $1. Check the inbox (and the spam folder)."; return 0 ;;
    3)
      say "Test message: nothing was sent. ${out:-MAIL_DRIVER=log does not deliver mail.}"
      return 3
      ;;
    *)
      printf 'Test message to %s failed (exit %s):\n' "$1" "$rc" >&2
      printf '%s\n' "$out" | tail -n 8 | sed 's/^/  /' >&2
      return 1
      ;;
  esac
}

mail_setup() {
  local provider="" from="" host="" port="" secure="" user="" user_given=false
  local pw_stdin=false key_stdin=false no_tls=false test_to="" keep=false skip_test=false
  local pw="" apikey="" interactive=false wrote=false cur keep_it kept_failed=false
  CLI_CONTEXT="statter mail setup"
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
    case "$1" in
      --provider) cli_need_value "$1" $#; provider="$2"; shift ;;
      --from) cli_need_value "$1" $#; from="$2"; shift ;;
      --host) cli_need_value "$1" $#; host="$2"; shift ;;
      --port) cli_need_value "$1" $#; port="$2"; shift ;;
      --secure) cli_need_value "$1" $#; secure="$2"; shift ;;
      --user) cli_need_value "$1" $#; user="$2"; user_given=true; shift ;;
      --test-to) cli_need_value "$1" $#; test_to="$2"; shift ;;
      --password-stdin) pw_stdin=true ;;
      --api-key-stdin) key_stdin=true ;;
      --no-require-tls) no_tls=true ;;
      --skip-test) skip_test=true ;;
      --keep-on-failure) keep=true ;;
      --password | --api-key) usage_error "$1 is not accepted: a secret on the command line shows up in the process list. Use ${1}-stdin" ;;
      *) usage_error "unknown option: $1" ;;
    esac
    shift
  done
  if [ "$WANT_HELP" = true ]; then help_mail; exit 0; fi
  [ "$pw_stdin" = true ] && [ "$key_stdin" = true ] && usage_error "--password-stdin and --api-key-stdin both read stdin; use one"
  cli_require_home

  if [ "$pw_stdin" = true ]; then
    cli_read_stdin_line || usage_error "--password-stdin: nothing was read from stdin"
    pw="$STDIN_VALUE"
  elif [ "$key_stdin" = true ]; then
    cli_read_stdin_line || usage_error "--api-key-stdin: nothing was read from stdin"
    apikey="$STDIN_VALUE"
  fi

  if [ -z "$provider" ]; then
    if cli_tty_ready; then
      interactive=true
      cur="$(cli_env_get MAIL_DRIVER)"
      case "$cur" in smtp | resend) ;; *) cur=smtp ;; esac
      cli_ask "Mail provider (smtp, resend or log):" "$cur"
      provider="$REPLY_VALUE"
    else
      usage_error "--provider smtp|resend|log is required"
    fi
  fi
  case "$provider" in smtp | resend | log) ;; *) usage_error "--provider must be smtp, resend or log" ;; esac

  local cur_from cur_host
  cur_from="$(cli_env_get MAIL_FROM_EMAIL)"; cur_host="$(cli_env_get SMTP_HOST)"
  # The template's placeholder is not a sender anyone chose.
  [ "$cur_from" != noreply@example.com ] || cur_from=""
  if [ "$interactive" != true ] && cli_tty_ready; then
    case "$provider" in
      smtp) { [ -z "${from:-$cur_from}" ] || [ -z "${host:-$cur_host}" ]; } && interactive=true ;;
      resend) { [ -z "${from:-$cur_from}" ] || { [ -z "$apikey" ] && [ -z "$(cli_env_get RESEND_API_KEY)" ]; }; } && interactive=true ;;
    esac
  fi

  local cur_port cur_user
  cur_port="$(cli_env_get SMTP_PORT)"; cur_user="$(cli_env_get SMTP_USER)"
  mail_resolve from "$from" "$cur_from" "Sender address (MAIL_FROM_EMAIL):" "$interactive"
  if [ "$provider" = smtp ]; then
    mail_resolve host "$host" "$cur_host" "SMTP host:" "$interactive"
    mail_resolve port "$port" "${cur_port:-587}" "SMTP port:" "$interactive"
    if [ "$user_given" != true ]; then mail_resolve user "" "$cur_user" "SMTP user (empty = no authentication):" "$interactive"; fi
    if [ -z "$secure" ]; then
      if [ "$port" = 465 ]; then secure=true; else secure=false; fi
      if [ "$interactive" = true ]; then cli_ask "Implicit TLS (true) or STARTTLS (false):" "$secure"; secure="$REPLY_VALUE"; fi
    fi
    if [ -z "$pw" ]; then pw="${STATTER_SMTP_PASSWORD:-}"; fi
    if [ -z "$pw" ] && [ "$interactive" = true ]; then cli_ask_secret "SMTP password (Enter keeps the current one):"; pw="$REPLY_VALUE"; fi
  elif [ "$provider" = resend ]; then
    if [ -z "$apikey" ] && [ "$interactive" = true ]; then cli_ask_secret "Resend API key (Enter keeps the current one):"; apikey="$REPLY_VALUE"; fi
  fi

  [ "$provider" = log ] || statter_valid_email "$from" || usage_error "a valid sender address is needed (--from)"
  [ -z "$from" ] || statter_valid_email "$from" || usage_error "'$from' is not a valid email address"
  if [ "$provider" = smtp ]; then
    [ -n "$host" ] || usage_error "--host is required for smtp"
    statter_valid_domain "$host" || usage_error "'$host' is not a valid hostname"
    mail_valid_port "$port" || usage_error "'$port' is not a valid port"
    case "$secure" in true | false) ;; *) usage_error "--secure must be true or false" ;; esac
    if [ -n "$user" ] && [ -z "$pw" ] && [ -z "$(cli_env_get SMTP_PASSWORD)" ]; then
      usage_error "SMTP user $user needs a password: --password-stdin, STATTER_SMTP_PASSWORD or a terminal"
    fi
  elif [ "$provider" = resend ]; then
    [ -n "$apikey" ] || [ -n "$(cli_env_get RESEND_API_KEY)" ] || usage_error "resend needs an API key: --api-key-stdin or a terminal"
  fi
  local v problem
  for v in "$from" "$host" "$user" "$pw" "$apikey"; do
    problem="$(cli_value_problem "$v")"
    [ -z "$problem" ] || die "a mail setting $problem; pick another value"
  done

  if [ -z "$test_to" ]; then
    test_to="$(cli_env_get BOOTSTRAP_ADMIN_EMAIL)"
    if [ -z "$test_to" ] && [ "$skip_test" != true ] && [ "$DRY_RUN" != true ] && cli_tty_ready; then
      cli_ask "Send the test message to:" ""
      test_to="$REPLY_VALUE"
    fi
  fi
  if [ -n "$test_to" ] && ! statter_valid_email "$test_to"; then usage_error "'$test_to' is not a valid email address"; fi

  cfg_reset
  cfg_add_set MAIL_DRIVER "$provider"
  [ -z "$from" ] || cfg_add_set MAIL_FROM_EMAIL "$from"
  if [ "$provider" = smtp ]; then
    cfg_add_set SMTP_HOST "$host"
    cfg_add_set SMTP_PORT "$port"
    cfg_add_set SMTP_SECURE "$secure"
    if [ "$user_given" = true ] || [ -n "$user" ]; then cfg_add_set SMTP_USER "$user"; fi
    [ -z "$pw" ] || cfg_add_set SMTP_PASSWORD "$pw"
    if [ "$no_tls" = true ]; then cfg_add_set SMTP_REQUIRE_TLS false; fi
  elif [ "$provider" = resend ] && [ -n "$apikey" ]; then
    cfg_add_set RESEND_API_KEY "$apikey"
  fi
  cfg_drop_noops

  if [ "$DRY_RUN" = true ]; then
    plan "mail provider: $provider; $ENV_FILE would change:"
    cfg_preview
    [ "${#CFG_KEYS[@]}" -gt 0 ] || plan "(no change: .env already has these values)"
    plan "then: API validation, restart of api, wait until healthy${test_to:+, test message to $test_to}"
    return 0
  fi

  if [ "${#CFG_KEYS[@]}" -gt 0 ]; then
    cfg_write
    wrote=true
    say "Updated $ENV_FILE (backup: $CLI_BACKUP):"
    cfg_preview
    cfg_validate || exit 1
  else
    say "$ENV_FILE already has these mail settings."
  fi

  if [ "$NO_RESTART" = true ]; then
    say "Not restarting (--no-restart); no test message was sent. Apply with:  $(cli_dc_hint) up -d api"
    return 0
  fi
  if ! cli_docker_ok; then
    say "Docker is not available here: the settings are saved, not applied or tested."
    say "On the server:  $(cli_dc_hint) up -d api   then   statter mail test <email>"
    return 0
  fi
  if [ "$wrote" = true ]; then
    say "Restarting: api"
    cli_dc up -d api || die "'up -d api' failed; the settings are saved (backup: $CLI_BACKUP)"
  fi
  cli_wait_healthy api || warn "the api is not healthy yet; the test message may fail"

  local rc=0
  if [ "$skip_test" = true ]; then
    say "Test message skipped (--skip-test)."
  elif [ -z "$test_to" ]; then
    say "No test message sent: pass --test-to <email> to try the settings."
  else
    mail_send_test "$test_to" || rc=$?
  fi

  if [ "$rc" -eq 1 ]; then
    [ "$wrote" = true ] || exit 1
    keep_it="$keep"
    if [ "$keep_it" != true ] && [ "$ASSUME_YES" != true ] && cli_tty_ready; then
      cli_ask "Keep these settings anyway? [y/N]" ""
      case "$REPLY_VALUE" in y | Y | yes | YES) keep_it=true ;; esac
    fi
    if [ "$keep_it" != true ]; then
      cli_restore_env || die "could not restore $ENV_FILE; the previous copy is $CLI_BACKUP"
      say "Restored $ENV_FILE from $CLI_BACKUP; restarting api with the previous settings."
      cli_dc up -d api || warn "'up -d api' failed; run it yourself"
      cli_wait_healthy api || true
      exit 1
    fi
    warn "keeping the settings although the test message failed"
    kept_failed=true
  fi

  say
  say "Mail driver: $provider${from:+, sender $from}${host:+, server $host:$port ($([ "$secure" = true ] && echo 'implicit TLS' || echo STARTTLS))}"
  if [ "$wrote" = true ]; then
    say "To undo:    cp $CLI_BACKUP $ENV_FILE && $(cli_dc_hint) up -d api"
  fi
  [ "$kept_failed" != true ] || exit 1
  return 0
}

cmd_mail() {
  local sub="${1:-}"
  CLI_CONTEXT="statter mail"
  case "$sub" in
    setup) shift; mail_setup "$@" ;;
    status | test)
      shift
      CLI_CONTEXT="statter mail $sub"
      POS=()
      while [ $# -gt 0 ]; do
        cli_take_common "$@"
        if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
        case "$1" in -*) usage_error "unknown option: $1" ;; *) POS+=("$1") ;; esac
        shift
      done
      if [ "$WANT_HELP" = true ]; then help_mail; exit 0; fi
      cli_require_home
      if [ "$sub" = status ]; then
        [ ${#POS[@]} -eq 0 ] || usage_error "mail status takes no arguments"
        if cli_docker_ok; then
          api_cli mail-status </dev/null || exit $?
        else
          mail_status_from_env
          warn "Docker is not available: read from $ENV_FILE, not from the running api"
        fi
      else
        [ ${#POS[@]} -eq 1 ] || usage_error "mail test needs one recipient: statter mail test <email>"
        statter_valid_email "${POS[0]}" || usage_error "'${POS[0]}' is not a valid email address"
        cli_need_docker
        mail_send_test "${POS[0]}" || exit $?
      fi
      ;;
    -h | --help | help) help_mail ;;
    "") help_mail >&2; exit 2 ;;
    *)
      cli_take_common "$@"
      if [ "$WANT_HELP" = true ]; then help_mail; exit 0; fi
      usage_error "unknown mail command: $sub"
      ;;
  esac
}
