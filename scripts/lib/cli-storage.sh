#!/usr/bin/env bash
# Source it, do not run it.
# The secret access key comes from stdin or a hidden prompt, never from an argument.

help_storage() {
  cat <<'EOF'
Usage: statter storage <set|status|unset> [options]

File uploads (avatars, logos, status page assets) are off until you point Statter at an
S3-compatible bucket: AWS S3, Cloudflare R2, Backblaze B2, Wasabi or your own MinIO.

  set        configure the bucket and restart the api
  status     show whether uploads are enabled (no secrets)
  unset      disable uploads (clears AWS_S3_BUCKET and AWS_PUBLIC_FILE_BASE_URL)

set options:
  --bucket <name>            bucket name
  --region <name>            default us-east-1 (R2: auto)
  --endpoint <url|none>      S3 API URL of a non-AWS store; none = AWS S3
  --public-endpoint <url|none>  address browsers use; default: the endpoint
  --public-file-url <url|none>  base of file links when reads use another address than uploads
                             (R2 custom domain, CloudFront); none = built from the endpoint
  --path-style true|false    default true when an endpoint is set, else false
  --access-key-id <id>       key id of a key limited to this bucket
  --secret-key-stdin         read the secret access key from the first line of stdin
                             (asked on a terminal otherwise)
  --yes, --dry-run, --no-restart, --dir <path>

Values you do not pass stay as they are; on a terminal they are asked one by one, with the
current ones as defaults ("none" clears an endpoint).

unset options:
  --forget-keys              also clear AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY

Examples:
  statter storage set                                  # interactive
  printf '%s\n' "$SECRET" | statter storage set --bucket statter-files --region eu-central-1 \
    --access-key-id AKIA... --secret-key-stdin
  printf '%s\n' "$SECRET" | statter storage set --bucket statter --region auto \
    --endpoint https://<account>.r2.cloudflarestorage.com \
    --public-file-url https://files.example.com --access-key-id "$KEY_ID" --secret-key-stdin
  statter storage status
EOF
}

storage_valid_bucket() { printf '%s' "$1" | grep -Eq '^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$'; }
storage_valid_url() { printf '%s' "$1" | grep -Eq '^https?://[^[:space:]/][^[:space:]]*$'; }
storage_valid_file_url() { storage_valid_url "$1" && ! printf '%s' "$1" | grep -q '[?#]'; }
storage_valid_region() { printf '%s' "$1" | grep -Eq '^[A-Za-z0-9-]+$'; }

storage_status() {
  local bucket region endpoint public fileurl style key secret on=disabled
  bucket="$(cli_env_get AWS_S3_BUCKET)"
  region="$(cli_env_get AWS_REGION)"
  endpoint="$(cli_env_get AWS_ENDPOINT)"
  public="$(cli_env_get AWS_PUBLIC_ENDPOINT)"
  fileurl="$(cli_env_get AWS_PUBLIC_FILE_BASE_URL)"
  style="$(cli_env_get AWS_FORCE_PATH_STYLE)"
  key="$(cli_env_get AWS_ACCESS_KEY_ID)"
  secret="$(cli_env_get AWS_SECRET_ACCESS_KEY)"
  # The same condition the API uses to create its S3 client.
  if [ -n "$bucket" ] && [ -n "$key" ] && [ -n "$secret" ]; then on=enabled; fi
  say "uploads:         $on"
  say "bucket:          ${bucket:-(not set)}"
  say "region:          ${region:-us-east-1}"
  say "endpoint:        ${endpoint:-(AWS S3)}"
  say "public endpoint: ${public:-(same as endpoint)}"
  say "file base URL:   ${fileurl:-(built from the endpoint)}"
  say "path style:      ${style:-false}"
  say "access key id:   $([ -n "$key" ] && echo set || echo '(not set)')"
  say "secret key:      $([ -n "$secret" ] && echo set || echo '(not set)')"
  if [ "$on" = disabled ]; then say "Enable with:     statter storage set"; fi
}

storage_set() {
  local bucket="" region="" endpoint="" public="" fileurl="" style="" key="" secret="" secret_stdin=false
  local endpoint_given=false public_given=false interactive=false rc=0 origin
  local cur_endpoint cur_public cur_style
  CLI_CONTEXT="statter storage set"
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
    case "$1" in
      --bucket) cli_need_value "$1" $#; bucket="$2"; shift ;;
      --region) cli_need_value "$1" $#; region="$2"; shift ;;
      --endpoint) cli_need_value "$1" $#; endpoint="$2"; endpoint_given=true; shift ;;
      --public-endpoint) cli_need_value "$1" $#; public="$2"; public_given=true; shift ;;
      --public-file-url) cli_need_value "$1" $#; fileurl="$2"; shift ;;
      --path-style) cli_need_value "$1" $#; style="$2"; shift ;;
      --access-key-id) cli_need_value "$1" $#; key="$2"; shift ;;
      --secret-key-stdin) secret_stdin=true ;;
      --secret-key | --secret-access-key) usage_error "$1 is not accepted: a secret on the command line shows up in the process list. Use --secret-key-stdin" ;;
      *) usage_error "unknown option: $1" ;;
    esac
    shift
  done
  if [ "$WANT_HELP" = true ]; then help_storage; exit 0; fi
  cli_require_home

  if [ "$secret_stdin" = true ]; then
    cli_read_stdin_line || usage_error "--secret-key-stdin: nothing was read from stdin"
    secret="$STDIN_VALUE"
  fi

  cur_endpoint="$(cli_env_get AWS_ENDPOINT)"
  cur_public="$(cli_env_get AWS_PUBLIC_ENDPOINT)"
  cur_style="$(cli_env_get AWS_FORCE_PATH_STYLE)"
  if [ -z "$bucket" ] && cli_tty_ready; then interactive=true; fi

  mail_resolve bucket "$bucket" "$(cli_env_get AWS_S3_BUCKET)" "Bucket name:" "$interactive"
  mail_resolve region "$region" "$(cli_env_get AWS_REGION)" "Region (R2: auto):" "$interactive"
  region="${region:-us-east-1}"
  mail_resolve endpoint "$endpoint" "$cur_endpoint" "S3 endpoint URL (none = AWS S3):" "$interactive"
  [ "$endpoint" != none ] || endpoint=""
  [ "$endpoint" = "$cur_endpoint" ] || endpoint_given=true
  endpoint="${endpoint%/}"

  # Browsers must reach the host the upload URL is signed for, so it follows a changed endpoint.
  if [ "$public_given" != true ]; then
    if [ "$endpoint_given" = true ]; then public="$endpoint"; else public="$cur_public"; fi
    if [ "$interactive" = true ]; then
      cli_ask "Public endpoint, as browsers see it (none = same as endpoint):" "${public:-none}"
      public="$REPLY_VALUE"
    fi
  fi
  [ "$public" != none ] || public=""
  public="${public%/}"

  mail_resolve fileurl "$fileurl" "$(cli_env_get AWS_PUBLIC_FILE_BASE_URL)" "Public file base URL (none = built from the endpoint):" "$interactive"
  [ "$fileurl" != none ] || fileurl=""
  fileurl="${fileurl%/}"

  if [ -z "$style" ]; then
    if [ "$endpoint_given" = true ]; then
      if [ -n "$endpoint" ]; then style=true; else style=false; fi
    else
      style="${cur_style:-$([ -n "$endpoint" ] && echo true || echo false)}"
    fi
    if [ "$interactive" = true ]; then cli_ask "Path-style addressing (true or false):" "$style"; style="$REPLY_VALUE"; fi
  fi

  mail_resolve key "$key" "$(cli_env_get AWS_ACCESS_KEY_ID)" "Access key id:" "$interactive"
  if [ -z "$secret" ] && cli_tty_ready; then
    if [ "$interactive" = true ] || [ -z "$(cli_env_get AWS_SECRET_ACCESS_KEY)" ]; then
      cli_ask_secret "Secret access key (Enter keeps the current one):"
      secret="$REPLY_VALUE"
    fi
  fi

  [ -n "$bucket" ] || usage_error "--bucket is required"
  storage_valid_bucket "$bucket" || usage_error "'$bucket' is not a valid bucket name (3-63 characters: a-z, 0-9, '.' and '-')"
  storage_valid_region "$region" || usage_error "'$region' is not a valid region"
  if [ -n "$endpoint" ]; then storage_valid_url "$endpoint" || usage_error "--endpoint must be an http(s) URL without spaces"; fi
  if [ -n "$public" ]; then storage_valid_url "$public" || usage_error "--public-endpoint must be an http(s) URL without spaces"; fi
  if [ -n "$fileurl" ]; then storage_valid_file_url "$fileurl" || usage_error "--public-file-url must be an http(s) URL without spaces, '?' or '#'"; fi
  case "$style" in true | false) ;; *) usage_error "--path-style must be true or false" ;; esac
  [ -n "$key" ] || usage_error "an access key id is needed: --access-key-id"
  if [ -z "$secret" ] && [ -z "$(cli_env_get AWS_SECRET_ACCESS_KEY)" ]; then
    usage_error "a secret access key is needed: --secret-key-stdin or a terminal"
  fi
  local v problem
  for v in "$endpoint" "$public" "$fileurl" "$key" "$secret"; do
    problem="$(cli_value_problem "$v")"
    [ -z "$problem" ] || die "a storage setting $problem; pick another value"
  done
  case "$key$secret" in *[[:space:]]*) die "the access key id and the secret must not contain spaces" ;; esac

  cfg_reset
  cfg_add_set AWS_S3_BUCKET "$bucket"
  cfg_add_set AWS_REGION "$region"
  cfg_add_set AWS_ENDPOINT "$endpoint"
  cfg_add_set AWS_PUBLIC_ENDPOINT "$public"
  cfg_add_set AWS_PUBLIC_FILE_BASE_URL "$fileurl"
  cfg_add_set AWS_FORCE_PATH_STYLE "$style"
  cfg_add_set AWS_ACCESS_KEY_ID "$key"
  [ -z "$secret" ] || cfg_add_set AWS_SECRET_ACCESS_KEY "$secret"

  cfg_commit || rc=$?
  [ "$rc" -eq 0 ] || { [ "$rc" -eq 2 ] && return 0; exit "$rc"; }

  origin="$(cli_app_url)"
  say
  say "Uploads are enabled for bucket $bucket. The bucket still needs, on the storage side:"
  say "  - public read (GetObject only, no listing) for the prefixes users/ and workspaces/"
  say "  - CORS: allow PUT (and GET, HEAD) from $origin"
  say "Example policy and CORS rules: https://statter.space/docs/self-hosting/storage"
  return 0
}

storage_unset() {
  local forget=false rc=0
  CLI_CONTEXT="statter storage unset"
  while [ $# -gt 0 ]; do
    cli_take_common "$@"
    if [ "$CLI_SHIFT" -gt 0 ]; then shift "$CLI_SHIFT"; continue; fi
    case "$1" in
      --forget-keys) forget=true ;;
      *) usage_error "unknown option: $1" ;;
    esac
    shift
  done
  if [ "$WANT_HELP" = true ]; then help_storage; exit 0; fi
  cli_require_home

  cfg_reset
  cfg_add_set AWS_S3_BUCKET ""
  cfg_add_set AWS_PUBLIC_FILE_BASE_URL ""
  if [ "$forget" = true ]; then
    cfg_add_set AWS_ACCESS_KEY_ID ""
    cfg_add_set AWS_SECRET_ACCESS_KEY ""
  fi
  cfg_commit || rc=$?
  [ "$rc" -eq 0 ] || { [ "$rc" -eq 2 ] && return 0; exit "$rc"; }
  say "File uploads are disabled. Files already in the bucket are not touched."
  return 0
}

cmd_storage() {
  local sub="${1:-}"
  CLI_CONTEXT="statter storage"
  case "$sub" in
    set) shift; storage_set "$@" ;;
    unset) shift; storage_unset "$@" ;;
    status)
      shift
      CLI_CONTEXT="statter storage status"
      while [ $# -gt 0 ]; do
        cli_take_common "$@"
        [ "$CLI_SHIFT" -gt 0 ] || usage_error "unknown argument: $1"
        shift "$CLI_SHIFT"
      done
      if [ "$WANT_HELP" = true ]; then help_storage; exit 0; fi
      cli_require_home
      storage_status
      ;;
    -h | --help | help) help_storage ;;
    "") help_storage >&2; exit 2 ;;
    *)
      cli_take_common "$@"
      if [ "$WANT_HELP" = true ]; then help_storage; exit 0; fi
      usage_error "unknown storage command: $sub"
      ;;
  esac
}
