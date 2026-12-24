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
| `apps/slack-bot`    | NestJS                  | Slack notifications and OAuth                                      |
| `apps/telegram-bot` | NestJS                  | Telegram notifications                                             |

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

Self-hosted (`DEPLOYMENT_MODE=self-hosted`): the window comes from `resolveHistoryDays` — 30 days on
community; on an enterprise license the license's `limits.historyDays`, else `RETENTION_HISTORY_DAYS`
(default 365) — the same precedence as the API. The scheduler resolves the edition once per run from
the `instance_license` row (signature checked locally, no license server).

- **License lost** (`expired`, `revoked`, `offline_expired`, or `invalid` after activation): the
  rollup prune is **suspended** with a warning. The 30-day community limit only truncates what the
  API reads and deletes nothing, so renewing restores the full history. Raw check pruning continues.
- **Manual deactivation** (row without a token, state `none`): the user chose community, so the
  rollup prune runs with the 30-day window and aggregates older than 30 days **are deleted**.

Reports looking back further than two days read the **hybrid source**: `buildDailySourceSql` builds
a `daily` relation from `check_rollups_daily` for rolled-up days and from raw `checks` for the rest.
Ranges of two days or less are read raw (hourly precision); longer ones start at a UTC midnight
(`core/lib/check-history-window.ts`). Plan history (`PLAN_HISTORY_DAYS` in `@statter/utils`) clamps
every analytics range, the CSV SLA export included.

## API

`apps/api/src/` — feature modules: `auth`, `users`, `workspace`, `members`, `invitations`,
`monitor`, `check`, `incident`, `analytics`, `notifications`, `maintenance-window`, `status-page`,
`ssl`, `tag`, `api-key`, `billing`, `heartbeat`, `preferences`. Infrastructure in `core/modules/`
(Redis, Resend mailer, S3 storage, Paddle). Enterprise modules `audit-log` and `integrations`
(issue trackers) live in `proprietary/` and are registered only through `ENTERPRISE_MODULES`
(see *Enterprise seams*).

- Global prefix `/api`; JWT in httpOnly cookies, OTP verification, OAuth (Google, GitHub, GitLab)
- Workspace from the `x-workspace-id` header (read from the `workspaceId` cookie)
- Internal routes behind `InternalApiKeyGuard`
- Plan limits in `billing/constants/limits.constants.ts`; the retention part lives in
  `@statter/utils` so the scheduler sees the same numbers

## Web

FSD: `app/`, `widgets/`, `features/`, `entities/`, `shared/`, plus `proprietary/` (enterprise slices,
see *Enterprise seams*). The server-side auth guard is in
`(app.statter.space)/[workspaceSlug]/layout.tsx`. Two axios instances: `axiosWithToken` (adds
`x-workspace-id`, SSR-safe) and `axiosDefault`. Monitors are grouped by normalized tags — there is
no "project" entity any more.

## Enterprise seams

Audit log and issue-tracker integrations are source-available and live in `proprietary/`
(`apps/api/src/proprietary/{audit-log,integrations}`, `apps/web/src/proprietary/`). Escalation and
on-call stay in the core. The core builds without `proprietary/`; it knows the enterprise code only
through these seams:

- **API:** `app.module.ts` spreads `ENTERPRISE_MODULES` from `proprietary/index.ts` — the only core
  import of `proprietary/`. Events and the action vocabulary the core emits are in `core/audit/`
  (`AuditLogAction`, `AUDIT_RECORD_EVENT`, `buildAuditEvent`); the audit module only listens.
  `IntegrationTargetService` is in `notifications/services/` because notification rules validate
  issue targets with it; `NotificationsModule` provides and exports it. TypeORM entities,
  migrations, `AUDIT_LOG_CAPABILITIES` / `INTEGRATION_CAPABILITIES`, `LicenseFeature`, the scheduler's
  audit-log prune and `INTEGRATION_SECRETS_KEYS` stay in the core.
- **Web:** `shared/lib/enterprise-slots` defines `EnterpriseSlots` (sidebar `navLinks`,
  `useIssueTrackerTargetOptions`) with empty defaults. `app/enterprise-slots-provider.tsx` fills them
  from `proprietary/slots.ts`; the sidebar and the notification-rule dialog read them through
  `useEnterpriseSlots()`. `proprietary/` mirrors the FSD layers (`entities/`, `shared/api/`,
  `features/`, `widgets/`, `pages/`) and imports only `@/entities`, `@/shared` and `@/proprietary/...`.
  Route `page.tsx` files stay in `app/` and import the page client from `proprietary/pages/`.

## Deployment modes and license

`DEPLOYMENT_MODE` is `cloud` (default; hosted SaaS, workspace plans, Paddle) or `self-hosted`
(`isSelfHosted()` in `@statter/utils`). Self-hosted replaces per-workspace plans with one
instance-wide **edition**: `community` (50 monitors, 10 members, 30 days, no enterprise features)
or `enterprise` (a signed license key carrying `LicenseFeature`s and optional limits).

**Self-hosted sign-up.** The first user on an empty instance (`UsersService.createAsFirstAdmin`:
transaction + `pg_advisory_xact_lock`, `countAll()` inside) is ADMIN and verified at once, and
`register` signs them in with cookies, no verification step. Later users verify by email code. With
no mail configured (the mail driver is `log`, set in Settings → Instance) registration codes are neither mailed nor logged: the plaintext is
kept in Redis (`verification:display:email:<email>` + the index set `verification:display-index`,
5-minute TTL, removed on confirm/re-issue/exhausted attempts) and the admin reads it at
`GET /instance/pending-verifications` (Members page); login 2FA is skipped in that mode.

```
instance_license (one row)  ← LicenseController (admin + email OTP) / LICENSE_KEY seeds it
   │  encrypted token with MONITOR_SECRETS_KEY, instanceId, lastValidatedAt, revokedAt
   ├─ api: EditionStateRefresher (every 60s + on LICENSE_CHANGED) → resolveEdition()
   │       → setEditionState() — the in-process EditionState read by getSelfHostedTier()
   ├─ api: LicenseValidationTask (30s after start, 02:00 + jitter; hourly retry while lapsed) → license server
   └─ scheduler: EditionService reads the row itself, once per run — no shared memory
```

`resolveEdition` verifies the signature locally and maps token + `lastValidatedAt` + `revokedAt` to
`active` / `grace` (14 days) / `expired` / `revoked` / `invalid` / `offline_expired`. The edition
state holder (`core/lib/edition-state.ts`) exists because plan helpers are synchronous and run
from DTO transforms with no request; `EditionStateRefresher` is its only writer. Gate features with
`hasFeature(tier, LicenseFeature.X)` or `@RequiresFeature` + `FeatureGuard`, never by reading the
edition directly. What happens to retention when a license is lost is under *Retention*. Code under
`proprietary/` is source-available (`LICENSE_PROPRIETARY.md`), not Apache. The license check is not
a technical protection against forking the Apache core; the protection is legal.

**License lost: reversible suspension.** Billing is not wired in self-hosted, so
`WORKSPACE_PLAN_CHANGED_EVENT` never fires and the destructive cloud downgrade listeners
(`StatusPagePlanListener` clears domain/CSS/branding and makes protected pages public) must not be
reused. Instead `EditionStateRefresher` emits `EDITION_TIER_CHANGED_EVENT {from, to}` on a tier
change and once after the first refresh at start (not awaited; failures only logged).
`IntegrationEditionChangedListener` (`proprietary/integrations/listeners/`) re-applies the tier through the same core as the cloud listener
(`IntegrationPlanChangedListener.applyCapabilities`): suspend with `settings.suspendedFrom`, resume
when covered again. Status pages are clamped on read only (the snapshot via `getEffectivePlan`,
`getAccess`, custom-domain resolution via `isCustomDomainServed()` → 404 for host lookups, slug
unaffected; no DB writes); `StatusPageAccessGuard` (password/IP) is never tier-dependent.
**Deliberate exceptions:** incident alerts, notification channels, escalation/on-call, API keys and
the audit-log writer are never disabled by a lost license, and multi-region monitors keep running in
all their regions (the scheduler dispatches from `monitor.regions`, and the incident consensus is
keyed on the same list; cutting dispatch would leave stale "down" votes and could prevent an
incident from opening or closing). Guards let an update through when it does not raise the stored
value (interval, regions subset, existing heartbeat, unchanged status page fields); error wording
comes from `billing/helpers/entitlement-message.ts` (cloud texts verbatim, self-hosted: Enterprise
license).

`GET /api/config` (public) tells the web app the mode, edition, sign-in providers, registration
state, mail and upload availability and enabled features; the web reads it instead of its own
env. A self-hosted API refuses to start with weak secrets (`validate-environment.ts`, scheduler and
worker check `INTERNAL_API_KEY`).

## Infrastructure

`infra/docker/docker-compose.yml` — PostgreSQL 17 and Redis 7 for development. A regional worker
deploys on its own with `docker-compose.worker.yml` (see `infra/docker/regional-workers.md`).

`infra/docker/docker-compose.selfhosted.yml` is the whole self-hosted stack: database, redis,
api, scheduler, worker, web, status and Caddy. File uploads go to an optional S3-compatible bucket
of the operator's (`statter storage set`). User docs: `apps/docs/content/docs/self-hosting/`.

- **Edge** (`Caddyfile.selfhosted`): `/api` → api, the rest → web, the status host → status (which
  exposes only `/api/public/status-pages/*`), on-demand TLS for custom domains. `/api/internal/*`
  and `/api/notifications/internal/*` answer 404; `/api/checks/internal` stays open for remote
  workers, behind the key. Caddy sets nosniff and Referrer-Policy everywhere, plus
  `frame-ancestors 'none'` and, over https, HSTS on the dashboard. Caddy's `ask` cannot send
  headers, so it probes a loopback listener in the same Caddyfile that adds `x-internal-api-key`.
- **Configuration**: `infra/docker/.env` from the template `.env.selfhosted.example`, generated by
  `scripts/selfhosted-init.sh` (from a clone) or `scripts/install.sh`.
- **Installer and CLI**: `install.sh` is a bootstrap. The installer lives in
  `scripts/lib/install-*.sh`, the `statter` command (`scripts/statter.sh`) in `scripts/lib/cli-*.sh`,
  the shared helpers and the single list of release assets in `scripts/lib/selfhosted-common.sh`. A
  release publishes all of them flat next to `SHA256SUMS`; `install.sh` run without a clone
  downloads its modules from the release, verifies each one and only then sources them.
- **Images and migrations**: the API runs migrations on start (`migrationsRun`, compiled by
  `yarn build:migrations` in `Dockerfile.api`). `publish-images.yml.skip` builds multi-arch images
  to GHCR.

AGENTS.md says app images skip `turbo prune`; the current `Dockerfile.*` all use it. Treat the
Dockerfiles as the truth until someone reconciles the two.
