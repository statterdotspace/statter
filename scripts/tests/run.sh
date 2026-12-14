#!/usr/bin/env bash
# Tests of scripts/statter.sh and scripts/install.sh. Not part of `turbo test` or pre-commit.
#   yarn test:scripts                       # all files
#   bash scripts/tests/run.sh test-mail     # files whose name contains the argument
#   STATTER_TEST_BASH=/bin/bash bash scripts/tests/run.sh   # another bash (3.2 on macOS)
#
# Hermetic: every test works in a throwaway sandbox (HOME, TMPDIR, STATTER_HOME and
# STATTER_BIN_DIR inside it) with stub docker/curl/wget/DNS tools first in PATH. At the end the
# runner compares `git status --porcelain` before and after and fails on any difference.
set -u

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$HERE/../.." && pwd)"
RUNNER_BASH="${STATTER_TEST_BASH:-${BASH:-bash}}"

# An ambient setting could point a command at a real installation.
if [ -n "${STATTER_HOME:-}" ] || [ -n "${STATTER_BIN_DIR:-}" ]; then
  echo "Refusing to run: STATTER_HOME / STATTER_BIN_DIR are set ($STATTER_HOME) and may point outside the test sandbox. Unset them." >&2
  exit 2
fi
if [ "$(id -u)" -eq 0 ] && [ -e /opt/statter ]; then
  echo "Refusing to run as root next to a real /opt/statter installation." >&2
  exit 2
fi
unset STATTER_TTY STATTER_SKIP_DOCKER STATTER_RELEASE_BASE STATTER_REPO STATTER_IMAGE_PREFIX STATTER_SMTP_PASSWORD

git_state() { git -C "$REPO_ROOT" status --porcelain 2>/dev/null || true; }
in_git=false
if git -C "$REPO_ROOT" rev-parse --is-inside-work-tree >/dev/null 2>&1; then in_git=true; fi
before=""
[ "$in_git" = true ] && before="$(git_state)"

TEST_ROOT="$(mktemp -d "${TMPDIR:-/tmp}/statter-tests.XXXXXX")" || exit 1
export TEST_ROOT
trap 'rm -rf "$TEST_ROOT"' EXIT

filter="${1:-}"
status=0
for f in "$HERE"/test-*.sh; do
  case "$(basename "$f")" in *"$filter"*) ;; *) continue ;; esac
  "$RUNNER_BASH" "$f" || status=1
done

pass=0; failed=0
for r in "$TEST_ROOT"/result.*; do
  [ -f "$r" ] || continue
  pass=$((pass + $(awk '{print $1}' "$r")))
  failed=$((failed + $(awk '{print $3}' "$r")))
done

if [ "$in_git" = true ]; then
  after="$(git_state)"
  if [ "$before" != "$after" ]; then
    echo "FAIL: the tests changed the working tree (git status --porcelain differs):" >&2
    diff <(printf '%s\n' "$before") <(printf '%s\n' "$after") >&2 || true
    status=1
  else
    echo "git status --porcelain is identical before and after."
  fi
fi

echo "Total: $pass passed, $failed failed"
[ "$failed" -eq 0 ] || status=1
exit "$status"
