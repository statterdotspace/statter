---
name: turborepo-build
description: Building and debugging the monorepo — turbo filters, rebuilding packages, phantom type errors, Docker images
---

For builds, type or lint oddities, and running checks over part of the monorepo.

```bash
yarn turbo run check-types --filter=api
yarn turbo run build --filter=@statter/database
yarn turbo run build --affected        # only what changed vs the base branch
```

`build` has `dependsOn: ["^build"]`, so dependencies are built for you.

**Packages come from `dist/`.** `@statter/*` resolve through `node_modules` symlinks to the built
output; there are no path aliases. A change in `packages/*` is invisible to consumers until the
package is rebuilt. Exception: `@statter/core` is `type: module` and ships raw presets, no build.

**Phantom type errors** after a merge or branch switch:

```bash
find . -name "*.tsbuildinfo" -not -path "*/node_modules/*" -delete
yarn turbo run build --filter="./packages/*" --force
```

For `web`, also clear `apps/web/dist`, `.next` and the generated types.

**OpenAPI.** `apps/docs` builds from the API spec: `api#generate:openapi` → `openapi:mdx` →
`docs#build`. Generation runs from `dist`, so `api` must be built. `openapi.json` and
`apps/docs/content/docs/api/**` are never hand-edited.

**Docker.** App images install the whole monorepo and deliberately skip `turbo prune` — it creates
duplicate `@nestjs/*` copies and breaks DI. Dev infra is `infra/docker/docker-compose.yml`
(Postgres 17 + Redis 7); the regional worker uses `docker-compose.worker.yml`. `yarn docker:down`
deletes the volumes — don't run it.
