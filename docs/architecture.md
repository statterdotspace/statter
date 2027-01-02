# Architecture

Detailed map. Overview and commands: `AGENTS.md`.

## Layout

Turborepo + yarn classic workspaces, one `yarn.lock` at the root.

| App                 | Stack                   | Role                                                              |
| ------------------- | ----------------------- | ------------------------------------------------------------------ |
| `apps/api`          | NestJS 11               | Main REST API: all business logic and authorization                |
| `apps/web`          | Next.js 16 (App Router) | Dashboard (`app.statter.space`), FSD                               |
| `apps/status`       | Next.js                 | Public status pages                                                |
| `apps/docs`         | Next.js + Fumadocs      | Docs; the API section is generated from the OpenAPI spec           |
| `apps/scheduler`    | NestJS (cron)           | Check dispatch plus retention (rollup, prune)                      |
| `apps/worker`       | NestJS (HTTP)           | Runs checks in its region, reports results back                    |
| `apps/integrations` | NestJS                  | Slack OAuth callback and Telegram bot (long polling); Discord later |

| Package             | Contents                                                                      |
| ------------------- | ------------------------------------------------------------------------------ |
| `@statter/database` | TypeORM entities, `DatabaseModule`, SQL builders (`queries/`), `data-source.ts`, migrations |
| `@statter/config`   | NestJS config factories: auth, DB, Redis, worker/dispatch, storage, mail, OAuth |
| `@statter/utils`    | Internal REST contract (`CheckJobPayload`, `CheckResultPayload`), slugs, plan retention |
| `@statter/ui`       | Shared React components                                                        |
| `@statter/core`     | Tooling presets only: TypeScript, ESLint (flat), Jest. No build step           |

Packages are consumed through their built `dist/` via `node_modules` symlinks — no path aliases.
A change inside a package is invisible to consumers until it is rebuilt.

## Check pipeline

```
scheduler (cron, every minute)
   → monitors whose interval elapsed, in batches until none is due
   → one CheckJobPayload per monitor × region, grouped per region
   → POST {WORKER_ENDPOINTS[region]}/internal/checks   (x-internal-api-key)
                ↓
worker (one HTTP instance per region)
   → acks 202, then runs the batch with at most WORKER_CONCURRENCY in flight
   → checkers: https, tcp, ping, dns, ssl  (checkers/checker-registry.service.ts)
   → POST CheckResultPayload → api /api/checks/internal (6 attempts over ~30s; 4xx fails fast)
                ↓
api (CheckModule)
   → persists the Check, emits an event
   → CheckResultListener updates that region's streak in monitor_region_states
   → an incident opens only once enough regions confirm (workspace policy, clamped to
     the monitor's region count)
```

No broker: both hops are REST behind `INTERNAL_API_KEY`. Dispatch is therefore **at-most-once** —
a region whose worker is down or missing from `WORKER_ENDPOINTS` loses that tick's jobs (counted as
`dropped`) and is dispatched again after the interval. `lastQueuedAt` is stamped even for
unreachable regions, because retrying inside the same tick would only spin.

A dispatch whose answer the scheduler never saw is retried once, so a batch can arrive twice; the
worker recognizes the repeat by `jobId` (`lib/job-id-memory.ts`) and acks without rerunning it.
The worker's backlog is a concurrency limiter, not a queue: not durable, a restart drops it.

## Retention

```
CheckRollupService  01:00 UTC → one row per monitor × region × closed UTC day
                                in check_rollups_daily (upsert, idempotent)
CheckPruneService   03:00 UTC → deletes raw checks past rawCheckRetentionDays and rolled-up
                                days past the plan's historyDays
```

Strictly in that order, and only over closed days — a missed night is caught up by the next run.
The cron timezone is pinned to UTC because the buckets are UTC days. Windows and batch sizes are
constants in `apps/scheduler/src/retention.constants.ts`: they decide what the product keeps, not
how a deployment is tuned.

Reports looking back further than two days read the **hybrid source**: `buildDailySourceSql` builds
a `daily` relation from `check_rollups_daily` for rolled-up days and from raw `checks` for the rest.
Ranges of two days or less are read raw (hourly precision); longer ones start at a UTC midnight
(`core/lib/check-history-window.ts`). Plan history (`PLAN_HISTORY_DAYS` in `@statter/utils`) clamps
every analytics range, the CSV SLA export included.

## API

`apps/api/src/` — feature modules: `auth`, `users`, `workspace`, `members`, `invitations`,
`monitor`, `check`, `incident`, `analytics`, `notifications`, `maintenance-window`, `status-page`,
`ssl`, `tag`, `api-key`, `billing`, `heartbeat`, `preferences`. Infrastructure in `core/modules/`
(Redis, Resend mailer, S3 storage, Paddle). `audit-log` (audit trail) and `integrations`
(GitHub/GitLab issue trackers) are regular modules in `src/audit-log` and `src/integrations`,
imported by `app.module.ts` (see *Audit log and integrations*).

- Global prefix `/api`; JWT in httpOnly cookies, OTP verification, OAuth (Google, GitHub, GitLab)
- Workspace from the `x-workspace-id` header (read from the `workspaceId` cookie)
- Internal routes behind `InternalApiKeyGuard`
- Plan limits in `billing/constants/limits.constants.ts`; the retention part lives in
  `@statter/utils` so the scheduler sees the same numbers

## Web

FSD: `app/`, `widgets/`, `features/`, `entities/`, `shared/`, (the audit log and integrations live in the
usual layers). The server-side auth guard is in
`(app.statter.space)/[workspaceSlug]/layout.tsx`. Two axios instances: `axiosWithToken` (adds
`x-workspace-id`, SSR-safe) and `axiosDefault`. Monitors are grouped by normalized tags — there is
no "project" entity any more.

## Audit log and integrations

Both are regular parts of the product. Escalation and on-call live in `notifications`/alerting.

- **API:** `src/audit-log` and `src/integrations` are feature modules registered in
  `app.module.ts`. Events and the action vocabulary other modules emit are in `core/audit/`
  (`AuditLogAction`, `AUDIT_RECORD_EVENT`, `buildAuditEvent`); the audit module only listens.
  `IntegrationTargetService` is in `notifications/services/` because notification rules validate
  issue targets with it; `NotificationsModule` provides and exports it. TypeORM entities,
  migrations, `AUDIT_LOG_CAPABILITIES` / `INTEGRATION_CAPABILITIES`, the scheduler's
  audit-log prune and `INTEGRATION_SECRETS_KEYS` live in `@statter/database`, `billing/` and the scheduler.
- **Web:** `entities/{audit-log,integration}`, `shared/api/{audit-log-api,integration-api}.ts`,
  `features/{audit-log,integration}`, `widgets/{audit-log,integrations-settings,incident-external-issues}`.
  The route clients are `app/(dashboard)/[workspaceSlug]/{audit-log,integrations}/page-client.tsx`.
  The sidebar lists both pages directly and the notification-rule hook reads issue-tracker
  targets from `entities/integration`.

## Infrastructure

`infra/docker/docker-compose.yml` — PostgreSQL 17 and Redis 7 for development. A regional worker
deploys on its own with `docker-compose.worker.yml` (see `infra/docker/regional-workers.md`).

AGENTS.md says app images skip `turbo prune`; the current `Dockerfile.*` all use it. Treat the
Dockerfiles as the truth until someone reconciles the two.
