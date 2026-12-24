# AGENTS.md

Instructions for AI agents in this repo. `CLAUDE.md` only points here.

**Always answer the user in Ukrainian.**

Read on demand: `docs/architecture.md` (apps, packages, pipelines), `docs/conventions.md`
(naming, DTOs, errors, imports, git), `docs/security.md` (authz, multi-tenancy, secrets).

## Commands

Turborepo + yarn classic workspaces. Tasks live in each `package.json`, orchestrated by `turbo.json`.

```bash
yarn install
yarn start:api          # :4000 — also web :3000, docs, status, scheduler, worker, slack-bot, telegram-bot
yarn docker:up          # Postgres 17 + Redis 7
yarn build | lint | test | check-types          # turbo run <task>, whole graph
yarn turbo run build --filter=api               # one workspace
yarn turbo run build --affected                 # only what changed vs base branch
yarn migration:generate packages/database/src/migrations/<Name>
yarn migration:run      # only with the user's permission
scripts/install.sh      # self-hosted one-line installer (also `upgrade`, `status`, `configure`, `forget-admin-password`; `--local --dry-run` to try); only a bootstrap: the installer is scripts/lib/install-*.sh (read from disk in a clone, downloaded + checked against SHA256SUMS under curl | bash); shared helpers and the one release-asset list (STATTER_INSTALL_LIBS / STATTER_CLI_LIBS / STATTER_TOP_ASSETS) in scripts/lib/selfhosted-common.sh
scripts/statter.sh      # `statter` command for self-hosted installs (configure = install.sh configure, config, domain, storage, license, admin, start/stop/restart/logs, backup/restore, uninstall; modules scripts/lib/cli-*.sh); a new module goes into the asset list, which the release workflow and `test-syntax.sh` check; `yarn test:scripts` runs its hermetic tests (not in turbo/pre-commit)
```

NestJS apps build with `nest build`, web apps with `next build`, `@statter/*` libs with
`tsc -p tsconfig.lib.json` into their `dist/`. `@statter/core` ships raw presets, no build.

## Architecture

Uptime monitoring platform. 8 apps, 5 packages. Packages resolve through `node_modules` symlinks
to their built `dist/` — no path aliases. `build` has `dependsOn: ["^build"]`.

| App                               | Purpose                                                   |
| --------------------------------- | --------------------------------------------------------- |
| `api` — NestJS 11                 | REST API: auth, workspaces, monitors, incidents, billing  |
| `web` — Next.js 16 (App Router)   | Dashboard, Feature-Sliced Design                          |
| `status` / `docs` — Next.js       | Public status pages / Fumadocs, API part from OpenAPI     |
| `scheduler` — NestJS cron         | Dispatches check jobs to regional workers; retention      |
| `worker` — NestJS HTTP            | Runs checks for one region, reports back to api           |
| `slack-bot`, `telegram-bot`       | Notifications and OAuth                                   |

| Package             | Contents                                                                  |
| ------------------- | ------------------------------------------------------------------------- |
| `@statter/database` | TypeORM entities, `DatabaseModule`, SQL builders (`queries/`), migrations |
| `@statter/config`   | NestJS config factories: auth, DB, Redis, dispatch, storage, mail, OAuth  |
| `@statter/utils`    | Internal REST contract (`CheckJobPayload`, `CheckResultPayload`), slugs, plan retention |
| `@statter/ui`       | Shared React components                                                    |
| `@statter/core`     | Presets only: TypeScript, ESLint flat, Jest                                |

**Pipeline.** Scheduler wakes every minute, picks monitors whose interval elapsed, POSTs job batches to
each region's worker. Worker acks 202, runs them with bounded concurrency, POSTs each result to
`/api/checks/internal`. API persists it; an incident opens only once enough regions confirm.
No broker — both hops are REST behind `INTERNAL_API_KEY`, so dispatch is at-most-once.
Raw `checks` roll up into `check_rollups_daily` at 01:00 UTC, prune at 03:00 UTC; reads older than
two days go through the hybrid daily source. Details and failure modes: `docs/architecture.md`.

**API** (`apps/api/src/`): feature modules `auth`, `users`, `workspace`, `members`, `invitations`,
`monitor`, `check`, `incident`, `analytics`, `notifications`, `maintenance-window`, `status-page`,
`ssl`, `tag`, `api-key`, `billing`, `heartbeat`, `preferences`; infrastructure in `core/modules/`
(Redis, Resend mailer, S3 storage, Paddle).

- Global prefix `/api`; JWT in httpOnly cookies; OTP on login and registration; Google/GitHub/GitLab OAuth
- Workspace comes from the `x-workspace-id` header (read from the `workspaceId` cookie)
- Internal routes: `InternalApiKeyGuard` + `x-internal-api-key` against `INTERNAL_API_KEY`

**Web** (`apps/web/src/`), FSD layers: `app/` (App Router; auth guard is server-side in
`(app.statter.space)/[workspaceSlug]/layout.tsx`), `widgets/` (composed sections), `features/`
(one user action, each with `ui/` + `model/`), `entities/` (types, Zod schemas, query keys),
`shared/` (`api/`, `ui/` shadcn, `config/`, `lib/`). The axios client has two instances:
`axiosWithToken` (sets `x-workspace-id`, SSR-safe) and `axiosDefault`; domain modules
(`monitorApi`, …) import from `shared/api`.

## Code style

### NestJS — guards

One guard, one precondition. Controllers check nothing themselves. Guards run in sequence, so a
guard must not throw before its own prerequisite is in place — return `true` and let the
responsible guard throw.

```ts
// WorkspaceExistsGuard only checks that the workspace exists.
async canActivate(context: ExecutionContext): Promise<boolean> {
  const request = context.switchToHttp().getRequest<RequestContext>();

  if (!request.user) return true;          // not our responsibility
  if (!request.workspaceId) return true;   // not our responsibility

  const workspace = await this.workspaceService.findById(request.workspaceId);
  if (!workspace) throw new NotFoundException('Workspace not found');

  request.workspace = workspace;
  return true;
}
```

Typical chain: `WorkspaceHeaderGuard` → `WorkspaceExistsGuard` → `WorkspaceMemberGuard` →
`WorkspaceWriteGuard` → `MonitorExistsGuard` → `MonitorWriteGuard`. Plan limits get their own
guards (`*-limit.guard.ts`, `*-plan.guard.ts`).

### NestJS — thin service, smart controller

A service only touches its TypeORM repository and returns data. Logic, decisions and orchestration
live in controllers, listeners or scheduled tasks. A service never injects another feature service;
only npm infrastructure (`ConfigService`, `JwtService`, `EventEmitter2`, `SchedulerRegistry`).

```ts
@Injectable()
export class MonitorService {
  constructor(@InjectRepository(MonitorOrm) private readonly repo: Repository<MonitorOrm>) {}

  findByIdAndWorkspaceId(id: string, workspaceId: string) {
    return this.repo.findOne({ where: { id, workspaceId } });
  }
}

@Post()
async create(@CurrentWorkspace() workspace: WorkspaceOrm, @Body() dto: CreateMonitorDto) {
  const tag = await this.tagService.findByIdAndWorkspaceId(dto.tagId, workspace.id);
  if (!tag) throw new NotFoundException('Tag not found');
  return this.monitorService.create({ ...dto, workspaceId: workspace.id });
}
```

Every method returning workspace data takes `workspaceId` and puts it in `where`.
`findOne({ where: { id } })` on a protected resource is IDOR.

### NestJS — entity decorators

Guards attach entities to `request`; controllers read them only through `createParamDecorator`,
never as `request.X`.

```ts
request.monitor = monitor;                                  // guard

export const CurrentMonitor = createParamDecorator(         // decorator
  (_data, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<RequestContext>().monitor ?? null
);

@Get(':monitorId')                                          // controller
@UseGuards(MonitorExistsGuard)
getOne(@CurrentMonitor() monitor: MonitorOrm) { ... }
```

Existing: `@CurrentUser()`, `@CurrentWorkspace()`, `@CurrentMember()`, `@CurrentMonitor()`,
`@CurrentIncident()`, `@CurrentTag()`, `@CurrentApiKey()`, `@CurrentStatusPage()`.
New resolving guard → new `@CurrentX()`.

### Frontend — FSD

Logic lives in `model/use-*.ts`; components call the hook and render. `useQuery`, `useMutation` or
form state in a component body is a violation.

```
features/monitor/create-monitor/
  model/use-create-monitor.ts   ← mutation, form state, errors
  ui/create-monitor-dialog.tsx  ← calls the hook, renders
  index.ts
```

`features/` hooks cover one action, `widgets/` hooks compose several, `entities/` hooks are pure
TanStack Query reads. Imports go down only: `app → widgets → features → entities → shared`;
a feature never imports a feature. Dates render through `shared/lib/date` with the user's timezone;
daily uptime buckets stay UTC.

### Environment

Each app has its own `.env`; every new variable also goes into `.env.example` with a fake value.

- **scheduler**: `WORKER_ENDPOINTS` (`region=baseUrl`, comma-separated), `INTERNAL_API_KEY`, the
  database connection, plus self-hosted `DEPLOYMENT_MODE`, `RETENTION_HISTORY_DAYS` and
  `MONITOR_SECRETS_KEY` (opens the stored license token; validated at start).
  Batch sizes, timeouts and retention windows are constants (`monitor-dispatch.service.ts`,
  `check-dispatch.service.ts`, `retention.constants.ts`) — they define the product, not a deployment.
- **worker**: `WORKER_REGION`, `WORKER_PORT`, `WORKER_API_BASE_URL`, `INTERNAL_API_KEY`, plus
  `WORKER_CONCURRENCY` (the one VPS-dependent knob). Retries and timeouts are constants.
- **web**: `NEXT_PUBLIC_API_URL` (default `http://localhost:4000/api`).
- **api / scheduler database and cache**: `DATABASE_URL` (`postgres://…`, TLS via `?sslmode=`) and
  `REDIS_URL` (api only; `redis://`, `rediss://` for TLS). No `DB_HOST`/`REDIS_HOST`-style parts.
- **self-hosted** (`DEPLOYMENT_MODE=self-hosted`, default `cloud`):
  `BOOTSTRAP_ADMIN_EMAIL`/`BOOTSTRAP_ADMIN_PASSWORD`, `RETENTION_HISTORY_DAYS`, `LICENSE_KEY`
  (fallback; the UI path is Settings → License), S3-compatible storage
  `AWS_ENDPOINT`/`AWS_PUBLIC_ENDPOINT`/`AWS_FORCE_PATH_STYLE`. Mail, OAuth (Google/GitHub) and
  registration live in the database (`instance_settings`) and are edited only in Settings → Instance
  (the env is not read for them); their secrets are sealed with `INTEGRATION_SECRETS_KEYS`. The API
  refuses to start unless `JWT_SECRET` and `INTERNAL_API_KEY` are ≥32 chars,
  `MONITOR_SECRETS_KEY` is 32 bytes base64 and `INTEGRATION_SECRETS_KEYS` is `kid:base64`.
  Bundled vs external Postgres/Redis: empty `DATABASE_URL`/`REDIS_URL` = the bundled `database`/`redis`
  services, which run only with `COMPOSE_PROFILES` `bundled-db`/`bundled-redis` (in `.env`; the api's
  `depends_on` is `required: false`, so Compose ≥ 2.20.2); `POSTGRES_*`/`REDIS_PASSWORD` are for the
  bundled ones only; `STATTER_CA_FILE` mounts a private CA (`NODE_EXTRA_CA_CERTS`). Behind the
  operator's own reverse proxy: `PROXY_MODE=behind` (Caddy serves plain HTTP, issues no
  certificates; `APP_SCHEME` stays the public scheme for URLs/HSTS), `TRUSTED_PROXIES` (CIDRs Caddy
  takes `X-Forwarded-*` from; required, `/0` only with explicit consent), `TRUST_PROXY_HOPS` (Caddy +
  external proxies, api validates 0–10), `BIND_ADDRESS`, `CADDY_ACCESS_LOG`. The installer
  takes `STATTER_DATABASE_URL`/`STATTER_REDIS_URL`/`STATTER_S3_SECRET_KEY` from the environment,
  never as arguments, and does not dump an external database on upgrade.
  Compose: `infra/docker/docker-compose.selfhosted.yml` + `.env.selfhosted.example`, secrets via
  `scripts/selfhosted-init.sh`; the compose-level variables (`APP_DOMAIN`, `STATUS_DOMAIN`, …) are
  in the docs (`apps/docs/content/docs/self-hosting/configuration.mdx`).

**Self-hosted rules.** `DEPLOYMENT_MODE` is not `selfHosted` in integration capabilities — the
latter means self-hosted *issue trackers*. The edition-state holder (`core/lib/edition-state.ts`)
has one writer, `EditionStateRefresher`. Check a license feature with `hasFeature` or
`@RequiresFeature` + `FeatureGuard`, never by reading the edition. `proprietary/` directories
(`LICENSE_PROPRIETARY.md`) hold the audit log and issue-tracker integrations plus new enterprise
features; escalation/on-call stay in the core. The core imports `proprietary/` only from
`app.module.ts` (`ENTERPRISE_MODULES`) and `apps/web/src/app/**`; shared seams are `core/audit/`,
`IntegrationTargetService` in `notifications/` and web `shared/lib/enterprise-slots`. Details:
`docs/conventions.md`.

Dev infra: `infra/docker/docker-compose.yml`. Regional worker: `docker-compose.worker.yml`
(see `infra/docker/regional-workers.md`). App images install the whole monorepo and deliberately
skip `turbo prune` — it duplicates `@nestjs/*` and breaks DI.

## Working rules

1. Read the neighbouring files before writing. New code must look like the existing code.
2. Minimal diff. No drive-by refactors, renames or reformatting.
3. Verify before reporting:
   ```bash
   yarn turbo run check-types --filter=<workspace>
   yarn turbo run lint --filter=<workspace>
   yarn turbo run test --filter=<workspace>   # if it has tests
   ```
4. Report honestly — a failing test or a skipped step is stated with its output.

**Never without being asked:** `yarn docker:down` (drops volumes), `migration:revert`, `git push`,
`git reset --hard`.
**Never:** commit `.env`, keys or tokens; edit `dist/`, `.next/`, `.turbo/`, `node_modules/`,
`openapi.json`, `apps/docs/content/docs/api/**`; edit an applied migration (write a new one).
Long-running processes go to the background, or not at all.

**Monorepo gotchas.** Changed `packages/*` → rebuild it, or consumers keep the old `dist/`.
Phantom type errors after a merge → delete `*.tsbuildinfo`, rebuild packages. `apps/docs` builds
from the API spec (`api#generate:openapi` → `openapi:mdx` → `docs#build`) and generates from
`dist`, so `api` must be built. Commits follow Conventional Commits; pre-commit runs
`turbo run lint --affected`.

## Agents

`architect` — design a change spanning several apps · `developer` — implement · `reviewer` —
review a diff · `security` — authz, workspace isolation, secrets · `tester` — tests and repros.
