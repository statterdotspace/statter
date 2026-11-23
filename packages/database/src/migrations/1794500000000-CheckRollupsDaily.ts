import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Daily check rollups — the table that makes retention possible.
 *
 * `checks` grows by one row per monitor × region × interval forever. Raw rows
 * are about to become prunable, so every report that looks further back than a
 * few weeks has to read a rolled-up day instead: one row per
 * monitor × region × UTC day, with the counts, the time-weighted downtime, the
 * latency summary and the distributions the analytics breakdowns group by.
 */
export class CheckRollupsDaily1794500000000 implements MigrationInterface {
  name = 'CheckRollupsDaily1794500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."check_rollups_daily_region_enum" AS ENUM('eu', 'ua', 'us', 'asia')`
    );

    await queryRunner.query(`
      CREATE TABLE "check_rollups_daily" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "monitor_id" uuid NOT NULL,
        "region" "public"."check_rollups_daily_region_enum" NOT NULL,
        "day" date NOT NULL,
        "total_checks" integer NOT NULL DEFAULT '0',
        "up_checks" integer NOT NULL DEFAULT '0',
        "down_checks" integer NOT NULL DEFAULT '0',
        "degraded_checks" integer NOT NULL DEFAULT '0',
        "timeout_checks" integer NOT NULL DEFAULT '0',
        "observed_seconds" numeric(14,3) NOT NULL DEFAULT '0',
        "down_seconds" numeric(14,3) NOT NULL DEFAULT '0',
        "degraded_seconds" numeric(14,3) NOT NULL DEFAULT '0',
        "latency_samples" integer NOT NULL DEFAULT '0',
        "latency_sum_ms" bigint NOT NULL DEFAULT '0',
        "latency_min_ms" integer,
        "latency_max_ms" integer,
        "latency_p50_ms" integer,
        "latency_p95_ms" integer,
        "latency_p99_ms" integer,
        "status_code_counts" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "failure_reason_counts" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "latency_bucket_counts" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_check_rollups_daily" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_check_rollups_daily_monitor_region_day" UNIQUE ("monitor_id", "region", "day")
      )
    `);

    // (monitor_id, day): every query against this table — "how far is this
    // monitor rolled up" (MAX(day) per monitor), the hybrid reads, and the
    // prune's `monitor_id IN (…) AND day < cutoff` — leads with monitor_id. The
    // unique index below starts with the region, so it cannot answer any of them.
    await queryRunner.query(
      `CREATE INDEX "IDX_check_rollups_daily_monitor_day" ON "check_rollups_daily" ("monitor_id", "day")`
    );
    await queryRunner.query(
      `ALTER TABLE "check_rollups_daily" ADD CONSTRAINT "FK_check_rollups_daily_monitor" FOREIGN KEY ("monitor_id") REFERENCES "monitors"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "check_rollups_daily" DROP CONSTRAINT "FK_check_rollups_daily_monitor"`
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_check_rollups_daily_monitor_day"`);
    await queryRunner.query(`DROP TABLE "check_rollups_daily"`);
    await queryRunner.query(`DROP TYPE "public"."check_rollups_daily_region_enum"`);
  }
}
