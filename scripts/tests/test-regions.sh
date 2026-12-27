#!/usr/bin/env bash
. "$(dirname "${BASH_SOURCE[0]}")/lib/harness.sh"

REGISTRY_TS="$SCRIPTS_DIR/../packages/utils/src/lib/regions.ts"

# The ids of MONITOR_REGIONS in the TypeScript registry, in order (one `id: '...'` per entry).
ts_region_ids() { sed -n "s/^    id: '\([a-z0-9-]*\)',\$/\1/p" "$REGISTRY_TS" | tr '\n' ' ' | sed 's/ *$//'; }

t_shell_regions_match_the_typescript_registry() {
  [ -f "$REGISTRY_TS" ] || { fail "missing $REGISTRY_TS"; return; }
  . "$SCRIPTS_DIR/lib/selfhosted-common.sh"
  assert_eq "$(ts_region_ids)" "$(statter_region_ids)"
}

t_the_default_region_is_in_the_registry() {
  . "$SCRIPTS_DIR/lib/selfhosted-common.sh"
  statter_valid_region "$STATTER_DEFAULT_REGION" || fail "default region $STATTER_DEFAULT_REGION is not in STATTER_REGIONS"
}

t_valid_region_accepts_ids_and_rejects_everything_else() {
  . "$SCRIPTS_DIR/lib/selfhosted-common.sh"
  statter_valid_region new-york || fail "new-york refused"
  statter_valid_region eu && fail "the retired eu was accepted"
  statter_valid_region "" && fail "an empty region was accepted"
  statter_valid_region "new" && fail "a prefix was accepted"
  assert_eq "New York, United States" "$(statter_region_label new-york)"
}
run_tests
