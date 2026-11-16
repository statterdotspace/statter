import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Multi-region monitoring.
 *
 * `monitors.region` (one location) becomes `monitors.regions` (a set), every
 * monitor × region pair gets its own streak in `monitor_region_states`, and an
 * incident records which regions had confirmed the failure. The workspace gets
 * an alerting policy that says how many of them must agree.
 */
export class MultiRegionMonitoring1794400000000 implements MigrationInterface {
  name = 'MultiRegionMonitoring1794400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── monitors.region → monitors.regions ──────────────────────────────────
    await queryRunner.query(
      `CREATE TYPE "public"."monitors_regions_enum" AS ENUM('eu', 'ua', 'us', 'asia')`
    );
    await queryRunner.query(
      `ALTER TABLE "monitors" ADD "regions" "public"."monitors_regions_enum"[] NOT NULL DEFAULT '{}'`
    );
    // Carry every existing monitor's single region over, so nothing loses the
    // location it was being checked from.
    await queryRunner.query(
      `UPDATE "monitors" SET "regions" = ARRAY["region"::text::"public"."monitors_regions_enum"]`
    );
    // Dropping the column takes its index with it.
    await queryRunner.query(`ALTER TABLE "monitors" DROP COLUMN "region"`);
    await queryRunner.query(`DROP TYPE "public"."monitors_region_enum"`);
    await queryRunner.query(
      `CREATE INDEX "IDX_monitors_regions" ON "monitors" USING GIN ("regions")`
    );

    // ── per-region state ────────────────────────────────────────────────────
    await queryRunner.query(
      `CREATE TYPE "public"."monitor_region_states_region_enum" AS ENUM('eu', 'ua', 'us', 'asia')`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."monitor_region_states_last_status_enum" AS ENUM('up', 'down', 'degraded', 'timeout')`
    );
    await queryRunner.query(`
      CREATE TABLE "monitor_region_states" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "monitor_id" uuid NOT NULL,
        "region" "public"."monitor_region_states_region_enum" NOT NULL,
        "last_status" "public"."monitor_region_states_last_status_enum",
        "last_checked_at" TIMESTAMP WITH TIME ZONE,
        "last_latency_ms" integer,
        "consecutive_failures" integer NOT NULL DEFAULT '0',
        "consecutive_successes" integer NOT NULL DEFAULT '0',
        "is_down" boolean NOT NULL DEFAULT false,
        "first_failure_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_monitor_region_states" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_monitor_region_states_monitor_region" UNIQUE ("monitor_id", "region")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_monitor_region_states_monitor_id" ON "monitor_region_states" ("monitor_id")`
    );
    await queryRunner.query(
      `ALTER TABLE "monitor_region_states" ADD CONSTRAINT "FK_monitor_region_states_monitor" FOREIGN KEY ("monitor_id") REFERENCES "monitors"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );

    // Seed one row per existing monitor × region from the monitor's own
    // counters: a monitor that is down right now must stay down, instead of
    // having its incident resolved by the first result that arrives.
    await queryRunner.query(`
      INSERT INTO "monitor_region_states" (
        "monitor_id", "region", "last_status", "last_checked_at", "last_latency_ms",
        "consecutive_failures", "consecutive_successes", "is_down"
      )
      SELECT
        m."id",
        r."region"::text::"public"."monitor_region_states_region_enum",
        CASE WHEN m."last_status" IN ('up', 'down', 'degraded', 'timeout')
          THEN m."last_status"::"public"."monitor_region_states_last_status_enum"
          ELSE NULL END,
        m."last_check_at",
        m."last_latency_ms",
        m."consecutive_failures",
        m."consecutive_successes",
        m."active_incident_id" IS NOT NULL
      FROM "monitors" m
      CROSS JOIN LATERAL unnest(m."regions") AS r("region")
    `);

    // ── which regions saw the failure ───────────────────────────────────────
    await queryRunner.query(
      `CREATE TYPE "public"."incidents_affected_regions_enum" AS ENUM('eu', 'ua', 'us', 'asia')`
    );
    await queryRunner.query(
      `ALTER TABLE "incidents" ADD "affected_regions" "public"."incidents_affected_regions_enum"[] NOT NULL DEFAULT '{}'`
    );

    // ── workspace confirmation policy ───────────────────────────────────────
    await queryRunner.query(`ALTER TABLE "workspaces" ADD "alerting_settings" jsonb`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "workspaces" DROP COLUMN "alerting_settings"`);

    await queryRunner.query(`ALTER TABLE "incidents" DROP COLUMN "affected_regions"`);
    await queryRunner.query(`DROP TYPE "public"."incidents_affected_regions_enum"`);

    await queryRunner.query(
      `ALTER TABLE "monitor_region_states" DROP CONSTRAINT "FK_monitor_region_states_monitor"`
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_monitor_region_states_monitor_id"`);
    await queryRunner.query(`DROP TABLE "monitor_region_states"`);
    await queryRunner.query(`DROP TYPE "public"."monitor_region_states_last_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."monitor_region_states_region_enum"`);

    // Back to a single region — the first one in the set wins.
    await queryRunner.query(
      `CREATE TYPE "public"."monitors_region_enum" AS ENUM('eu', 'ua', 'us', 'asia')`
    );
    await queryRunner.query(
      `ALTER TABLE "monitors" ADD "region" "public"."monitors_region_enum" NOT NULL DEFAULT 'eu'`
    );
    await queryRunner.query(
      `UPDATE "monitors" SET "region" = ("regions"[1])::text::"public"."monitors_region_enum" WHERE array_length("regions", 1) >= 1`
    );
    await queryRunner.query(`ALTER TABLE "monitors" ALTER COLUMN "region" DROP DEFAULT`);
    await queryRunner.query(`CREATE INDEX "IDX_monitors_region" ON "monitors" ("region")`);
    await queryRunner.query(`DROP INDEX "public"."IDX_monitors_regions"`);
    await queryRunner.query(`ALTER TABLE "monitors" DROP COLUMN "regions"`);
    await queryRunner.query(`DROP TYPE "public"."monitors_regions_enum"`);
  }
}
