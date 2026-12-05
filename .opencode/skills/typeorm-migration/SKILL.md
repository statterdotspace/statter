---
name: typeorm-migration
description: Schema changes in packages/database — entities, generating and reviewing migrations, impact on retention and large tables
---

For any schema or entity change in `packages/database/`.

```bash
# 1. change the entity in packages/database/src/entities/
# 2. rebuild — migrations generate from the built schema via data-source.ts
yarn turbo run build --filter=@statter/database
# 3. generate
yarn migration:generate packages/database/src/migrations/AddFooToBar
# 4. apply — only with the user's permission
yarn migration:run
```

`migration:revert` is never run. Applied migrations are never edited — a new change means a new
migration.

## Review the generated file

- Drop the spurious `ALTER`s TypeORM adds for mismatched types.
- `down()` must reverse `up()`.
- A new `NOT NULL` column on a non-empty table needs a `DEFAULT`, or three steps:
  add nullable → fill → set `NOT NULL`.
- Add indexes for new `WHERE` / `ORDER BY` / foreign keys. snake_case names, as in existing migrations.

## Large tables

`checks` and `check_rollups_daily` grow fast and are maintained by retention crons (rollup 01:00
UTC, prune 03:00 UTC), so locking changes are risky. If you touch them: `buildDailySourceSql` in
`packages/database/src/queries` mixes rolled-up days with raw `checks`, so a column change breaks
both branches at once; daily buckets are UTC; never query `checks` without a `LIMIT` and an index.

Afterwards: update the package `index.ts`, rebuild `@statter/database`, run `check-types` for
`api`, `scheduler` and `worker`.
