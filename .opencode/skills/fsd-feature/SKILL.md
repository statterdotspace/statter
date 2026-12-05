---
name: fsd-feature
description: Feature-Sliced Design in apps/web — picking a layer, hooks in model/, working with entities, shared/api and TanStack Query
---

For anything under `apps/web/src/`.

## Layers

| Layer       | What goes there                                                            |
| ----------- | -------------------------------------------------------------------------- |
| `app/`      | App Router: pages, layouts, providers; the server-side auth guard           |
| `widgets/`  | Composition of features/entities: sidebar, dashboard panels, tables         |
| `features/` | One user action: create a monitor, invite a member, sign in                 |
| `entities/` | Domain: types, Zod schemas, query keys, pure data hooks                     |
| `shared/`   | `api/` (axios + typed modules), `ui/` (shadcn), `config/`, `lib/`           |

Imports go down only: `app → widgets → features → entities → shared`. A feature never imports a
feature — lift shared pieces into `entities/` or `shared/`.

## The main rule

Logic lives in `model/use-*.ts`; the component calls the hook and renders. `useQuery`,
`useMutation` or form state in a component body is a violation.

```
features/monitor/create-monitor/
  model/use-create-monitor.ts    ← mutation, form, errors
  ui/create-monitor-dialog.tsx   ← calls the hook, renders
  index.ts
```

A `features/` hook covers one action, a `widgets/` hook composes several, an `entities/` hook is a
pure TanStack Query read.

## Data and UI

Requests go through the typed modules in `shared/api` (`monitorApi`, `workspaceApi`, …), never
axios in a component. Two instances: `axiosWithToken` (adds `x-workspace-id`, SSR-safe) and
`axiosDefault`. Query keys live in `entities/<domain>/` so invalidation doesn't spread. After a
mutation, invalidate the key instead of reloading.

Components come from `shared/ui` (shadcn); new general-purpose ones go there, not inside a feature.
Dates render through `shared/lib/date` with the user's timezone.
