# Contributing to Statter

First off, thank you for taking the time to contribute! 🎉 Statter is an
open-source uptime monitoring platform, and we welcome contributions of all
kinds — bug reports, feature requests, documentation, and code.

## Table of contents

- [Code of Conduct](#code-of-conduct)
- [Ways to contribute](#ways-to-contribute)
- [Development setup](#development-setup)
- [Project structure](#project-structure)
- [Coding conventions](#coding-conventions)
- [Commit messages](#commit-messages)
- [Pull request process](#pull-request-process)
- [Reporting bugs](#reporting-bugs)
- [Security issues](#security-issues)

## Code of Conduct

This project and everyone participating in it is governed by our
[Code of Conduct](CODE_OF_CONDUCT.md). By participating, you are expected to
uphold it.

## Ways to contribute

- **Report bugs** using the [bug report template](https://github.com/statterdotspace/statter/issues/new?template=bug_report.yml).
- **Request features** using the [feature request template](https://github.com/statterdotspace/statter/issues/new?template=feature_request.yml).
- **Improve documentation** — even fixing a typo helps.
- **Submit code** — pick up an issue labeled `good first issue` or `help wanted`.

Before starting significant work, please open an issue (or comment on an
existing one) so we can discuss the approach and avoid duplicated effort.

## Development setup

Statter is a [Turborepo](https://turborepo.dev) monorepo using **yarn (classic)
workspaces**. You'll need **Node.js 20+** (CI runs 22), **yarn 1.x**, and
**Docker**.

```bash
# 1. Fork & clone the repo
git clone https://github.com/statterdotspace/statter.git
cd statter

# 2. Install dependencies
yarn install

# 3. Copy env files (each app has its own .env.example)
#    Fill in the values as needed.

# 4. Start infrastructure (PostgreSQL, RabbitMQ, Redis)
yarn docker:up

# 5. Run the apps you need
yarn start:api          # NestJS API on :4000
yarn start:web          # Next.js frontend on :3000
yarn start:scheduler
yarn start:worker
```

## Project structure

| Path             | Description                                    |
| ---------------- | ---------------------------------------------- |
| `apps/api`       | NestJS REST API                                |
| `apps/web`       | Next.js frontend (Feature-Sliced Design)       |
| `apps/scheduler` | Publishes check jobs to RabbitMQ on a cron     |
| `apps/worker`    | Consumes check jobs, performs HTTP checks      |
| `apps/slack-bot` | Slack OAuth / notification service             |
| `apps/telegram-bot` | Telegram bot service                        |
| `packages/database` | TypeORM entities + `DatabaseModule`         |
| `packages/config`   | NestJS config factories                     |
| `packages/utils`    | Shared types & helpers                       |
| `packages/rabbitmq` | Shared RabbitMQ module & base classes        |
| `packages/core`     | `@statter/core` — shared TS / ESLint / Jest presets |

See [CLAUDE.md](../CLAUDE.md) for a detailed architecture overview.

## Coding conventions

Please read [CLAUDE.md](../CLAUDE.md) — it documents the conventions this
project follows, including:

- **NestJS**: thin services (data access only), smart controllers, one guard
  per precondition, custom `@CurrentX()` entity decorators.
- **Frontend**: Feature-Sliced Design; all business logic lives in
  `model/use-*.ts` hooks, UI components only render.

Before opening a PR, make sure lint and build pass for affected projects:

```bash
yarn turbo run lint --affected
yarn turbo run build --affected
```

## Commit messages

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>: <short summary>

feat: add incident timeline to monitor page
fix: correct workspace header parsing
docs: update contributing guide
chore: bump dependencies
```

Common types: `feat`, `fix`, `docs`, `refactor`, `chore`, `test`, `perf`.

## Pull request process

1. Fork the repo and create your branch from `main`.
2. Make your changes following the conventions above.
3. Ensure lint and build pass for affected projects.
4. Fill out the pull request template completely and link the related issue.
5. A maintainer will review your PR. Please be responsive to feedback.

Keep PRs focused — one logical change per PR is much easier to review.

## Reporting bugs

Use the [bug report template](https://github.com/statterdotspace/statter/issues/new?template=bug_report.yml)
and include reproduction steps, expected vs. actual behavior, and your
environment.

## Security issues

**Do not report security vulnerabilities through public issues.** Please follow
our [Security Policy](SECURITY.md) instead.

---

Thank you for making Statter better! ❤️
