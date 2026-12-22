# proprietary

Code in this directory is **not** Apache 2.0. It is licensed under [LICENSE_PROPRIETARY.md](../../../../LICENSE_PROPRIETARY.md) (source-available; production use requires a commercial agreement).

## Contents

- `audit-log/` — audit log API (list, CSV export, plan guard, listeners that persist `AUDIT_RECORD_EVENT`).
- `integrations/` — issue-tracker integrations (GitHub, GitLab): connections, targets, external issues, webhooks, delivery runners.
- `index.ts` — `ENTERPRISE_MODULES`, the only entry point from the core.

## Rules

- The core imports this directory **only** from `src/app.module.ts` (`ENTERPRISE_MODULES`). Code here never imports `app.module`.
- Code here may import the core freely. The core-owned seams it relies on: `core/audit/` (action vocabulary, `AUDIT_RECORD_EVENT`, `buildAuditEvent`) and `notifications/services/integration-target.service.ts`.
- TypeORM entities, migrations, billing capability matrices and `LicenseFeature` stay in the core (`@statter/database`, `billing/`).
- Every `.ts` file, specs included, starts with `// SPDX-License-Identifier: LicenseRef-Statter-Proprietary` (`yarn check:licenses`).
