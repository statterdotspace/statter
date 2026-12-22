# proprietary

Code in this directory is **not** Apache 2.0. It is licensed under [LICENSE_PROPRIETARY.md](../../../../LICENSE_PROPRIETARY.md) (source-available; production use requires a commercial agreement).

## Contents

It mirrors the FSD layers for the audit log and issue-tracker integrations:

- `entities/` — `audit-log`, `integration` (types, Zod schemas, query keys and hooks)
- `shared/api/` — `audit-log-api.ts`, `integration-api.ts` (use `apiClient` from `@/shared/api`)
- `features/` — `audit-log`, `integration`
- `widgets/` — `audit-log`, `integrations-settings`, `incident-external-issues`
- `pages/` — page clients for the `audit-log` and `integrations` routes
- `slots.ts` — what the core UI gets through `shared/lib/enterprise-slots` (sidebar links, issue-tracker options in the rule dialog)

## Rules

- Slices use the usual `ui/` + `model/` layout and import only downwards: `@/entities`, `@/shared` and `@/proprietary/...`. Never core `@/features` or `@/widgets` (`yarn check:licenses` fails on it; ESLint only warns).
- The core imports this directory **only** from `src/app/**`: route `page.tsx` files import the page clients and `enterprise-slots-provider.tsx` imports `slots.ts`. Everywhere else the import is blocked by ESLint (`no-restricted-imports`) and `yarn check:licenses`.
- Import slices through their own path or barrel, not through `@/shared/api` — proprietary APIs are not re-exported there.
- Every `.ts`/`.tsx` file starts with `// SPDX-License-Identifier: LicenseRef-Statter-Proprietary`, before `'use client'` (`yarn check:licenses`).
