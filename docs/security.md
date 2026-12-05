# Security requirements

Checklist for changes in `apps/api`, `apps/worker`, `apps/scheduler` and the bots. The `security`
agent checks exactly this.

## 1. Workspace isolation — the most important one

`x-workspace-id` comes from the client, so it proves nothing on its own.

- Protected routes run `WorkspaceHeaderGuard → WorkspaceExistsGuard → WorkspaceMemberGuard`,
  then the resource guards.
- Every query returning workspace data is narrowed:
  ```ts
  this.repo.findOne({ where: { id, workspaceId } });   // correct
  this.repo.findOne({ where: { id } });                // IDOR
  ```
- Nested entities are verified along the whole ownership chain, not just the direct parent.
- Plan limits (`billing/constants/limits.constants.ts`) are enforced by guards
  (`*-limit.guard.ts`, `*-plan.guard.ts`), not inside services.

## 2. Write permissions

Mutations add `WorkspaceWriteGuard` and the resource's `*WriteGuard`. Roles are checked by guards,
not by conditions in controllers. Operations on the last owner or last workspace have dedicated
guards (`workspace-last-remaining.guard.ts`, `can-remove-member.guard.ts`) — don't route around them.

## 3. Internal perimeter

Everything internal (`*-internal.controller.ts`, `POST /api/checks/internal`, `POST /internal/checks`
in the worker) sits behind `InternalApiKeyGuard` and `x-internal-api-key` checked against
`INTERNAL_API_KEY`. The key is not a substitute for the workspace check: an internal call still
only touches data of the monitor/workspace in question. Internal routes must be unreachable from a
browser session; public routes must not accept the internal key as authorization.

## 4. Authentication

JWT in httpOnly cookies, refresh as a separate strategy; tokens never reach localStorage, URLs or
logs. Everything non-public is behind `@Auth()` / `JwtAuthGuard` — a new public route is a
deliberate decision. OAuth callbacks validate `state`; OTP codes have a TTL and an attempt limit;
Paddle webhooks verify the signature before touching a subscription.

## 5. API keys

Generated with `randomBytes`, stored as a `sha256` hash only (`api-key/helpers/api-key-token.ts`),
shown to the user once, never logged or returned again. A key is workspace-scoped, with its own
routes (`*-identity.controller.ts`), and never has wider permissions than its owner.

## 6. Input

Every request body is a DTO with `class-validator` — no `@Body() body: any`. SQL outside
repositories (`packages/database/src/queries`) is parameterized; concatenating user input is
forbidden, `ORDER BY` included (column and direction come from a whitelist). File uploads validate
type and size, and a client filename never becomes a path.

## 7. Outbound requests

`apps/worker` fetches user-supplied URLs by design. Changes to the checkers must not widen that
surface: no unbounded redirect chains, no disabled timeouts, no logging whole response bodies.

## 8. Secrets and logs

`.env` never reaches git; a new variable goes into `.env.example` with an empty or fake value.
No tokens, keys, passwords, email bodies or full request headers in logs. No `password`,
`refreshToken` or key hashes in a response — the response DTO defines exactly what is returned.
Error messages expose no stack traces, SQL or table names; `core/filters/` is responsible for that.

## 9. Dependencies

A new dependency is a deliberate decision: needed, maintained, and worth what it pulls in
transitively. Versions are pinned by `yarn.lock`, which is never hand-edited.
