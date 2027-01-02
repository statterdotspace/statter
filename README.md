# Statter

Uptime monitoring platform — a [Turborepo](https://turborepo.dev) monorepo built
with **NestJS** and **Next.js**, managed with **yarn (classic) workspaces**.

## Requirements

- Node.js 20+
- yarn 1.x
- Docker (PostgreSQL, Redis)

## Getting started

```bash
# Install dependencies (single lockfile at the repo root)
yarn install

# Start infrastructure
yarn docker:up

# Run an app in dev mode
yarn start:api          # NestJS API on :4000
yarn start:web          # Next.js frontend on :3000
yarn start:scheduler
yarn start:worker
yarn start:integrations    # Slack OAuth + Telegram bot on :4002
```

## Common tasks

Turborepo orchestrates per-package scripts and respects the dependency graph
(`turbo.json`).

```bash
yarn build              # build everything (turbo run build)
yarn lint               # lint everything
yarn test               # run tests
yarn check-types        # type-check everything

# Scope to one workspace
yarn turbo run build --filter=api
yarn turbo run dev   --filter=web

# Only what changed since the base branch
yarn turbo run build --affected
```

## Workspaces

| Path                   | Description                                            |
| ---------------------- | ----------------------------------------------------- |
| `apps/api`             | NestJS REST API (auth, workspaces, monitors, billing) |
| `apps/web`             | Next.js frontend (Feature-Sliced Design)              |
| `apps/scheduler`       | POSTs check jobs to the regional workers on a cron    |
| `apps/worker`          | HTTP service: runs check jobs, reports results to the API |
| `apps/integrations`    | Slack OAuth + Telegram bot service (one app, module per provider) |
| `packages/database`    | TypeORM entities, `DatabaseModule`, migrations        |
| `packages/config`      | NestJS config factories                               |
| `packages/utils`       | Shared types & helpers                                |
| `packages/core`        | `@statter/core` — shared TypeScript / ESLint / Jest presets (subpath exports) |

Internal libraries are consumed via the `@statter/*` alias, resolved through
yarn-workspace `node_modules` symlinks to each package's built `dist/`.

## Regional workers

Each monitoring region is a separate worker instance deployed in that location
— one VPS per region, no VPN. See
[infra/docker/regional-workers.md](infra/docker/regional-workers.md) for the
env vars, a ready compose file, and how cross-region confirmation decides when
an incident opens.

## Check retention

Raw check rows are kept for a short window and everything older is read from
daily aggregates, so history does not grow without bound and a year-long report
still works. The scheduler runs two cron jobs once a night (UTC):

```
01:00  roll closed UTC days up into check_rollups_daily
03:00  delete raw checks past the raw window, aggregates past the plan
```

Order matters: the prune job never deletes raw rows past the day a monitor has
been rolled up through, so aggregation always comes first. Both jobs page
through every monitor they have work for; the windows and batch sizes live in
`apps/scheduler/src/retention.constants.ts`. Windows:

| Data                              | Kept for                                                        |
| --------------------------------- | --------------------------------------------------------------- |
| raw `checks` rows                 | `RETENTION.rawCheckRetentionDays` (35), capped by the plan       |
| daily aggregates                  | the workspace plan's `historyDays` (Free 30 → Enterprise 3650)   |

Reports longer than two days read aggregates and raw rows together, so the
numbers do not change when raw rows are pruned; shorter ranges stay raw, which
is what keeps per-hour charts exact. An SLA report for any range inside the
plan's window is exported from the analytics page, or from
`GET /api/analytics/sla-report.csv`.

## Database migrations

```bash
yarn build:migrations       # compile migrations
yarn migration:run          # apply
yarn migration:revert       # roll back
yarn migration:generate ./packages/database/src/migrations/<Name>
```

See [AGENTS.md](AGENTS.md) for the full architecture overview and coding
conventions.

## License

Statter is a closed, proprietary commercial project. Copyright 2026-present Statter.
All rights reserved; see [LICENSE.MD](LICENSE.MD). The code may not be copied,
modified, distributed or used without the written permission of the copyright holder.
