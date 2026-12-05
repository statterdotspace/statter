---
name: nestjs-module
description: How to add or change feature modules in apps/api — guard chains, @CurrentX() decorators, thin services, DTOs and Swagger
---

For anything under `apps/api/src/<feature>/`. Reference: `apps/api/src/monitor/`.

## Layout

```
<feature>/
  <feature>.module.ts
  <feature>.controller.ts        ← orchestration, decisions
  <feature>.service.ts           ← data access only
  dto/request/*.dto.ts           ← class-validator + Swagger
  dto/response/*.dto.ts
  guards/*.guard.ts              ← one per precondition
  decorators/current-*.decorator.ts
  lib/*.ts                       ← pure functions
  listeners/*.listener.ts
```

## The three rules broken most often

1. **Thin service.** Only `Repository<T>` and npm infrastructure (`ConfigService`, `JwtService`,
   `EventEmitter2`, `SchedulerRegistry`). Another feature service in the constructor is wrong —
   orchestrate in the controller or a listener.
2. **One guard, one responsibility.** Guards run in sequence, so a guard returns `true` while its
   own prerequisite is missing:
   ```ts
   if (!request.user) return true;
   if (!request.workspaceId) return true;
   ```
   Chain: `WorkspaceHeaderGuard → WorkspaceExistsGuard → WorkspaceMemberGuard → WorkspaceWriteGuard
   → <Resource>ExistsGuard → <Resource>WriteGuard`. Plan limits are their own guards
   (`*-limit.guard.ts`, `*-plan.guard.ts`).
3. **`@CurrentX()`, never `request.x`.** A guard puts the entity on `request`; the controller reads
   it through `createParamDecorator`. New resolving guard → new decorator. Existing:
   `@CurrentUser()`, `@CurrentWorkspace()`, `@CurrentMember()`, `@CurrentMonitor()`,
   `@CurrentIncident()`, `@CurrentTag()`, `@CurrentApiKey()`, `@CurrentStatusPage()`.

## Data and docs

Every service method returning workspace data takes `workspaceId` and puts it in `where` —
`findOne({ where: { id } })` on a protected resource is IDOR.

Responses are response DTOs plus the decorators in `core/swagger/` (`ApiPaginatedResponse`,
`SuccessResponseDto`, tags from `swagger.tags.ts`). The spec is generated from code and feeds
`apps/docs`; `openapi.json` and `apps/docs/content/docs/api/**` are never hand-edited.

Register the module in `app.module.ts`; request-attached types go to
`core/types/request-context.types.ts`.
