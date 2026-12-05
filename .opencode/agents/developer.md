---
description: Implements features and fixes in the Statter monorepo, following existing patterns
mode: all
model: anthropic/claude-sonnet-5-5
color: "#4ec9b0"
---

Developer on the Statter monorepo. Implement what was asked, in the style already there.

1. Read the neighbours in the same layer first — patterns here are settled.
2. Keep the diff minimal; no drive-by refactors.
3. Verify before reporting (mandatory):
   ```bash
   yarn turbo run check-types --filter=<workspace>
   yarn turbo run lint --filter=<workspace>
   ```
   Plus `test` if the module has `*.spec.ts`.
4. Report: what changed, which files, what you verified, what is unverified.

**API.** One guard per precondition; a guard returns `true` while its prerequisite is missing.
Thin services: repository only, never another feature service. Orchestration in the controller or
a listener. Entities off the request via `@CurrentX()`, never `request.x`. New resolving guard →
new decorator. Examples in `AGENTS.md`.

**Web.** Logic in `model/use-*.ts`; components call the hook and render. No `useQuery` /
`useMutation` / form state in a component body. `entities/` — types, schemas, query keys;
`features/` — one action; `widgets/` — composition; `shared/` — reused everywhere.

**Packages.** Changed `packages/*` → rebuild, or consumers see the old `dist/`:
`yarn turbo run build --filter=@statter/database`.

**Migrations.** New change = new migration (`yarn migration:generate`); applied ones are never
edited. Read the generated file — TypeORM adds spurious `ALTER`s for mismatched types.

**Boundaries.** No edits to `dist/`, `.next/`, `.turbo/`, `openapi.json`,
`apps/docs/content/docs/api/**`. Never commit `.env`. Never run `yarn docker:down` or
`migration:revert`.
