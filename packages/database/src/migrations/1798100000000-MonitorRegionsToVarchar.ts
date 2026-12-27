import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Probe regions stop being a Postgres enum.
 *
 * The list of data centers now lives in one registry in code
 * (`MONITOR_REGIONS` in `@statter/utils`), so adding a city is no longer a
 * migration. Every region column becomes `varchar`, and the old regions are
 * renamed to concrete data-center cities:
 *
 *   eu → stockholm    ua → stockholm    us → new-york    asia → singapore
 *
 * `eu` and `ua` land on the same city, so rows that would now collide on a
 * unique constraint are merged deliberately before the type change:
 *
 *  - `monitor_region_states` (unique monitor_id + region): the most recently
 *    updated row wins, the other is deleted.
 *  - `check_rollups_daily` (unique monitor_id + region + day): the two days are
 *    merged into one row. Counts, seconds, latency samples and latency sum add
 *    up; min/max take the extremes; p50/p95/p99 become the sample-weighted
 *    average of the two (an approximation — exact percentiles cannot be
 *    recombined from percentiles); the status-code / failure-reason / latency
 *    bucket jsonb maps add up per key. The row with more latency samples is kept
 *    (so its id survives), the other is deleted. The scheduler re-rolls the last
 *    few days from raw `checks` after the migration anyway, which then overwrites
 *    the approximation for days that still have raw data.
 *  - `monitors.regions` / `incidents.affected_regions` (arrays): mapped, then
 *    de-duplicated keeping the first occurrence, so `regions[1]` (the heartbeat
 *    region) is stable.
 *
 * LOCKS: `checks.region` is rewritten with `ALTER COLUMN … TYPE … USING` — a full
 * table rewrite (and rebuild of its indexes) under ACCESS EXCLUSIVE. `checks`
 * and `check_rollups_daily` are the big tables: run this in a maintenance
 * window with api / scheduler / worker stopped, and expect it to take roughly as
 * long as it takes to rewrite `checks` (minutes for tens of millions of rows).
 * Everything runs in the migration's transaction, so a failure leaves the schema
 * untouched.
 */
export class MonitorRegionsToVarchar1798100000000 implements MigrationInterface {
  name = 'MonitorRegionsToVarchar1798100000000';

  private static readonly UP_MAP: Record<string, string> = {
    eu: 'stockholm',
    ua: 'stockholm',
    us: 'new-york',
    asia: 'singapore',
  };

  /**
   * Best effort. Several cities fold into the same legacy value, and `ua` (which
   * had its own enum value) cannot be recovered at all — it stays `eu`.
   */
  private static readonly DOWN_MAP: Record<string, string> = {
    stockholm: 'eu',
    london: 'eu',
    'new-york': 'us',
    toronto: 'us',
    singapore: 'asia',
  };

  private static readonly DOWN_FALLBACK = 'eu';

  /** `CASE <expr> WHEN … END` over a text expression; unknown values pass through (up) or fall back (down). */
  private static mapSql(
    expr: string,
    map: Record<string, string>,
    fallback: string | null
  ): string {
    const whens = Object.entries(map)
      .map(([from, to]) => `WHEN '${from}' THEN '${to}'`)
      .join(' ');
    return `(CASE ${expr} ${whens} ELSE ${fallback === null ? expr : `'${fallback}'`} END)`;
  }

  public async up(queryRunner: QueryRunner): Promise<void> {
    const map = (expr: string) =>
      MonitorRegionsToVarchar1798100000000.mapSql(
        expr,
        MonitorRegionsToVarchar1798100000000.UP_MAP,
        null
      );

    await this.dedupeRegionStates(queryRunner, map);
    await this.mergeRollups(queryRunner, map);

    // Small tables first: a surprise fails before the big rewrite starts.
    await this.convertArrayColumn(queryRunner, {
      table: 'monitors',
      column: 'regions',
      enumType: 'monitors_regions_enum',
      map,
      toVarchar: true,
      index: true,
    });
    await this.convertArrayColumn(queryRunner, {
      table: 'incidents',
      column: 'affected_regions',
      enumType: 'incidents_affected_regions_enum',
      map,
      toVarchar: true,
      index: false,
    });

    for (const [table, column] of [
      ['monitor_region_states', 'region'],
      ['check_rollups_daily', 'region'],
      ['checks', 'region'],
    ]) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE character varying USING ${map(`"${column}"::text`)}`
      );
    }

    await queryRunner.query(`DROP TYPE "public"."monitor_region_states_region_enum"`);
    await queryRunner.query(`DROP TYPE "public"."check_rollups_daily_region_enum"`);
    await queryRunner.query(`DROP TYPE "public"."checks_region_enum"`);
    await queryRunner.query(`DROP TYPE "public"."monitors_regions_enum"`);
    await queryRunner.query(`DROP TYPE "public"."incidents_affected_regions_enum"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const legacy = `ENUM('eu', 'ua', 'us', 'asia')`;
    for (const type of [
      'checks_region_enum',
      'check_rollups_daily_region_enum',
      'monitor_region_states_region_enum',
      'monitors_regions_enum',
      'incidents_affected_regions_enum',
    ]) {
      await queryRunner.query(`CREATE TYPE "public"."${type}" AS ${legacy}`);
    }

    const map = (expr: string) =>
      MonitorRegionsToVarchar1798100000000.mapSql(
        expr,
        MonitorRegionsToVarchar1798100000000.DOWN_MAP,
        MonitorRegionsToVarchar1798100000000.DOWN_FALLBACK
      );

    // Lossy: london/stockholm and new-york/toronto collapse into one legacy value.
    await this.dedupeRegionStates(queryRunner, map);
    await this.mergeRollups(queryRunner, map);

    await this.convertArrayColumn(queryRunner, {
      table: 'monitors',
      column: 'regions',
      enumType: 'monitors_regions_enum',
      map,
      toVarchar: false,
      index: true,
    });
    await this.convertArrayColumn(queryRunner, {
      table: 'incidents',
      column: 'affected_regions',
      enumType: 'incidents_affected_regions_enum',
      map,
      toVarchar: false,
      index: false,
    });

    for (const [table, column, type] of [
      ['monitor_region_states', 'region', 'monitor_region_states_region_enum'],
      ['check_rollups_daily', 'region', 'check_rollups_daily_region_enum'],
      ['checks', 'region', 'checks_region_enum'],
    ]) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE "public"."${type}" USING ${map(`"${column}"::text`)}::"public"."${type}"`
      );
    }
  }

  /** Keeps one `monitor_region_states` row per monitor and mapped region: the most recently updated. */
  private async dedupeRegionStates(
    queryRunner: QueryRunner,
    map: (expr: string) => string
  ): Promise<void> {
    await queryRunner.query(`
      DELETE FROM "monitor_region_states" s
      USING (
        SELECT "id", ROW_NUMBER() OVER (
          PARTITION BY "monitor_id", ${map(`"region"::text`)}
          ORDER BY "updated_at" DESC, "last_checked_at" DESC NULLS LAST, "id"
        ) AS rn
        FROM "monitor_region_states"
      ) d
      WHERE s."id" = d."id" AND d.rn > 1
    `);
  }

  /** Merges `check_rollups_daily` rows that would share (monitor, mapped region, day). See the class comment. */
  private async mergeRollups(
    queryRunner: QueryRunner,
    map: (expr: string) => string
  ): Promise<void> {
    const sums = [
      'total_checks',
      'up_checks',
      'down_checks',
      'degraded_checks',
      'timeout_checks',
      'observed_seconds',
      'down_seconds',
      'degraded_seconds',
      'latency_samples',
      'latency_sum_ms',
    ];
    const percentiles = ['latency_p50_ms', 'latency_p95_ms', 'latency_p99_ms'];
    const jsonMaps = ['status_code_counts', 'failure_reason_counts', 'latency_bucket_counts'];

    await queryRunner.query(`
      CREATE TEMP TABLE "_rollup_merge" AS
      SELECT
        (array_agg("id" ORDER BY "latency_samples" DESC, "total_checks" DESC, "id"))[1] AS keep_id,
        "monitor_id",
        "day",
        ${map(`"region"::text`)} AS target,
        ${sums.map((column) => `SUM("${column}") AS "${column}"`).join(',\n        ')},
        MIN("latency_min_ms") AS "latency_min_ms",
        MAX("latency_max_ms") AS "latency_max_ms",
        ${percentiles
          .map(
            (column) => `ROUND(
          SUM("${column}"::numeric * "latency_samples") FILTER (WHERE "${column}" IS NOT NULL)
          / NULLIF(SUM("latency_samples") FILTER (WHERE "${column}" IS NOT NULL), 0)
        ) AS "${column}"`
          )
          .join(',\n        ')},
        ${jsonMaps.map((column) => `'{}'::jsonb AS "${column}"`).join(',\n        ')}
      FROM "check_rollups_daily"
      GROUP BY "monitor_id", "day", ${map(`"region"::text`)}
      HAVING COUNT(*) > 1
    `);

    for (const column of jsonMaps) {
      await queryRunner.query(`
        UPDATE "_rollup_merge" m SET "${column}" = (
          SELECT COALESCE(jsonb_object_agg(t.k, t.v), '{}'::jsonb)
          FROM (
            SELECT e.key AS k, SUM(e.value::numeric)::bigint AS v
            FROM "check_rollups_daily" r
            CROSS JOIN LATERAL jsonb_each_text(r."${column}") e
            WHERE r."monitor_id" = m."monitor_id"
              AND r."day" = m."day"
              AND ${map(`r."region"::text`)} = m.target
            GROUP BY e.key
          ) t
        )
      `);
    }

    const assigned = [...sums, 'latency_min_ms', 'latency_max_ms', ...percentiles, ...jsonMaps];
    await queryRunner.query(`
      UPDATE "check_rollups_daily" r SET
        ${assigned.map((column) => `"${column}" = m."${column}"`).join(',\n        ')},
        "updated_at" = now()
      FROM "_rollup_merge" m
      WHERE r."id" = m.keep_id
    `);
    await queryRunner.query(`
      DELETE FROM "check_rollups_daily" r
      USING "_rollup_merge" m
      WHERE r."monitor_id" = m."monitor_id"
        AND r."day" = m."day"
        AND ${map(`r."region"::text`)} = m.target
        AND r."id" <> m.keep_id
    `);
    await queryRunner.query(`DROP TABLE "_rollup_merge"`);
  }

  /**
   * Converts an enum[] column to varchar[] (or back), mapping and de-duplicating
   * the elements while keeping first-occurrence order.
   *
   * `USING` cannot contain a subquery, so the type changes first and the mapping
   * is an `UPDATE` while the column is varchar[] — in `down` that means the data
   * is mapped before it is cast back to the enum.
   */
  private async convertArrayColumn(
    queryRunner: QueryRunner,
    params: {
      table: string;
      column: string;
      enumType: string;
      map: (expr: string) => string;
      toVarchar: boolean;
      index: boolean;
    }
  ): Promise<void> {
    const { table, column, enumType, map, toVarchar, index } = params;
    const remap = `
      UPDATE "${table}" SET "${column}" = ARRAY(
        SELECT x.region FROM (
          SELECT ${map('u.region')} AS region, MIN(u.ord) AS first_ord
          FROM unnest("${column}") WITH ORDINALITY AS u(region, ord)
          GROUP BY 1
        ) x ORDER BY x.first_ord
      )::character varying[]
      WHERE cardinality("${column}") > 0
    `;

    if (index) await queryRunner.query(`DROP INDEX "public"."IDX_monitors_regions"`);
    await queryRunner.query(`ALTER TABLE "${table}" ALTER COLUMN "${column}" DROP DEFAULT`);

    if (toVarchar) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE character varying[] USING "${column}"::text[]::character varying[]`
      );
      await queryRunner.query(remap);
    } else {
      // Already varchar[] here: map and de-duplicate first, then cast to the enum.
      await queryRunner.query(remap);
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE "public"."${enumType}"[] USING "${column}"::text[]::"public"."${enumType}"[]`
      );
    }

    await queryRunner.query(`ALTER TABLE "${table}" ALTER COLUMN "${column}" SET DEFAULT '{}'`);
    if (index) {
      await queryRunner.query(
        `CREATE INDEX "IDX_monitors_regions" ON "${table}" USING GIN ("${column}")`
      );
    }
  }
}
