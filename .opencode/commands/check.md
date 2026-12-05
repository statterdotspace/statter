---
description: Run types, lint and tests for the affected workspaces
---
Check the repo after these changes:

!`git status --short && git diff --stat`

Work out the affected workspaces and run for those only:

```bash
yarn turbo run check-types --filter=<workspace>
yarn turbo run lint --filter=<workspace>
yarn turbo run test --filter=<workspace>
```

Affected `packages/*` must be rebuilt first. Phantom type errors (code that no longer exists) →
delete `*.tsbuildinfo` and rebuild.

Report as a table: workspace → check-types / lint / test → OK or the first error. Fix nothing
unless asked. $ARGUMENTS
