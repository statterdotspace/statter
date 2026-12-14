# Conventions

Core code style is in `AGENTS.md` (guards, thin services, `@CurrentX()`, FSD hooks). This file
covers the rest.

## Naming

kebab-case files with a role suffix; PascalCase classes with the same suffix.

```
monitor.service.ts          monitor-exists.guard.ts     create-monitor.dto.ts
current-monitor.decorator.ts  check-result.listener.ts  monitor.service.spec.ts
use-create-monitor.ts       create-monitor-dialog.tsx
```

Constants are SCREAMING_SNAKE_CASE in `constants/*.constants.ts`. Domain enums live in
`packages/database/src/entities/enums.ts` so every service sees them.

## API module layout

```
<feature>/
  <feature>.{module,controller,service}.ts
  dto/request/  dto/response/  guards/  decorators/  lib/  helpers/
  constants/  events/  listeners/  types/
```

Separate controllers per audience: public (`<feature>.controller.ts`), internal
(`<feature>-internal.controller.ts`, behind `InternalApiKeyGuard`), API-key
(`<feature>-identity.controller.ts`).

## DTOs

Request and response DTOs are separate classes in separate folders; an entity is never returned
straight from a controller. Validation is `class-validator` on request DTOs, custom rules in
`core/validators/`. Swagger decorators are mandatory — the spec is generated from code and feeds
`apps/docs`. Paginated responses use `ApiPaginatedResponse` from `core/swagger/`.

## Errors and effects

Throw standard NestJS exceptions, each from its own guard or the controller; the filters in
`core/filters/` turn them and DB errors into responses. Don't try/catch just to rethrow.

Side effects (emails, notifications, recomputation) go through `EventEmitter2` and listeners in
`listeners/`, not a direct call into another service. Events are classes in `events/*.event.ts`.

## Imports

Across packages only `@statter/*`, never a relative path across a boundary. Inside an app:
relative within a module, the `@/` alias across modules. In `apps/web` imports go down the FSD
layers only; a feature never imports a feature.

## Open-core and `proprietary/`

- Core is Apache 2.0. `apps/api/src/proprietary/` and `apps/web/src/proprietary/` are source-available
  ([LICENSE_PROPRIETARY.md](../LICENSE_PROPRIETARY.md)); production use needs a commercial agreement.
  One image ships both; the runtime gate is the license.
- New enterprise features go into `proprietary/`. License verification, `FeatureGuard` and the
  `license` module are core. Existing enterprise features (audit log, integrations,
  escalation/on-call) stay in place and are gated by `FeatureGuard`/tier, not moved.
- Import rule (ESLint `no-restricted-imports`): API — only `app.module.ts` imports
  `./proprietary` (`ENTERPRISE_MODULES`); web — only `src/app/**`. Inside `proprietary/` web uses
  FSD slices that import downwards only.
- Every `.ts`/`.tsx` under `proprietary/` starts with
  `// SPDX-License-Identifier: LicenseRef-Statter-Proprietary`, and no file outside has it.
  Check with `yarn check:licenses`.

## Dates

Format through `shared/lib/date` (date-fns + `@date-fns/tz`) with the user's timezone
(`users.timezone`). Daily uptime buckets are UTC and stay that way.

## Tests and git

Jest with `@statter/core/jest` presets, `<name>.spec.ts` next to the code, repositories mocked via
`getRepositoryToken`. Cover pure functions in `lib/` and `helpers/` first.

Conventional Commits (enforced by `commitlint`); the pre-commit hook runs
`yarn turbo run lint --affected`. `.env`, `dist/` and `.next/` never get committed.

## Before calling the work done

```bash
yarn turbo run check-types --filter=<workspace>
yarn turbo run lint --filter=<workspace>
yarn turbo run test --filter=<workspace>   # if it has tests
```
