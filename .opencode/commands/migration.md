---
description: Generate and review a TypeORM migration
---
Prepare a migration for: $ARGUMENTS

1. Change the entities in `packages/database/src/entities/`.
2. `yarn turbo run build --filter=@statter/database` (migrations generate from the built schema).
3. `yarn migration:generate packages/database/src/migrations/<Name>`.
4. **Read the generated file.** Drop the spurious `ALTER`s TypeORM adds for mismatched types;
   confirm `down()` reverses `up()`.
5. Check data impact: existing rows, `DEFAULT` or backfill for a new `NOT NULL`, locking on
   `checks` / `check_rollups_daily`.
6. Add indexes for new `WHERE` / `ORDER BY`.

`yarn migration:run` only with the user's permission; `migration:revert` never. Applied migrations
are not edited — a new change means a new migration.
