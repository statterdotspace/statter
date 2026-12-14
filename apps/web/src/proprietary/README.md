# proprietary

Code in this directory is **not** Apache 2.0. It is licensed under [LICENSE_PROPRIETARY.md](../../../../LICENSE_PROPRIETARY.md) (source-available; production use requires a commercial agreement).

## Rules

- Inside, use FSD slices (`features/`, `widgets/`) with the usual `ui/` + `model/` layout.
- Slices import only downwards: `@/entities`, `@/shared`. Never core `features/` or `widgets/`.
- Slices are wired in **only** from `src/app/**`. Everywhere else the import is blocked by ESLint (`no-restricted-imports`).
- Every `.ts`/`.tsx` file starts with `// SPDX-License-Identifier: LicenseRef-Statter-Proprietary` (`yarn check:licenses`).
