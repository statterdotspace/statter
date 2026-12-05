---
description: Create a new feature module in apps/api following project conventions
agent: developer
---
Create the NestJS feature module `$1` under `apps/api/src/`.

Reference: `apps/api/src/monitor/` and the NestJS section of `AGENTS.md`.

- layout: `<name>.{module,controller,service}.ts`, `dto/request/`, `dto/response/`, `guards/`,
  `decorators/`, `lib/` as needed
- thin service: TypeORM repository only, no other feature services
- one guard per precondition; it returns `true` while its prerequisite is missing
- chain starts with `WorkspaceHeaderGuard → WorkspaceExistsGuard → WorkspaceMemberGuard`;
  mutations add `WorkspaceWriteGuard`
- entity read through a new `@Current<Name>()` decorator
- DTOs with `class-validator` + Swagger decorators
- register in `app.module.ts`

What it should do: $2

Finish with `check-types` and `lint` for `api`.
