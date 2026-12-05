---
description: Create a feature in apps/web following Feature-Sliced Design
agent: developer
---
Create the feature `$1` under `apps/web/src/features/`.

Reference: a neighbouring feature in the same domain and the FSD section of `AGENTS.md`.

- layout: `features/<domain>/<action>/{model/use-<action>.ts, ui/<action>-*.tsx, index.ts}`
- all logic (mutation, form state, errors) in `model/use-*.ts`; the component renders
- types, Zod schemas, query keys go to `entities/<domain>/`
- requests through a typed module from `shared/api`, never axios directly
- UI from `shared/ui` (shadcn); new general components go there too
- export lifted into `features/index.ts`

What it should do: $2

Finish with `check-types` and `lint` for `web`.
