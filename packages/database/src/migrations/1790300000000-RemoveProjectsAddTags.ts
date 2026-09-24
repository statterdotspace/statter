import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Replaces the projects feature with normalised tags.
 *
 * - Adds `tags` (workspace-scoped) and `monitor_tags` (join) tables and
 *   backfills them from the old `monitors.tags` text[] column.
 * - Drops the projects feature entirely: `projects`, `project_members`,
 *   `project_member_monitors`, the `monitors.project_id` link and the
 *   per-member scoping that came with it.
 * - Drops the now-meaningless `workspace_limits.max_projects` limit and the
 *   `projectIds` routing condition stored in `notification_rules.conditions`.
 */
export class RemoveProjectsAddTags1790300000000 implements MigrationInterface {
  name = 'RemoveProjectsAddTags1790300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // --- tags ---
    await queryRunner.query(
      `CREATE TABLE "tags" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "workspace_id" uuid NOT NULL,
        "name" character varying(64) NOT NULL,
        "color" character varying(9),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_tags_workspace_name" UNIQUE ("workspace_id", "name"),
        CONSTRAINT "PK_tags" PRIMARY KEY ("id")
      )`
    );
    await queryRunner.query(`CREATE INDEX "IDX_tags_workspace_id" ON "tags" ("workspace_id")`);
    await queryRunner.query(
      `ALTER TABLE "tags" ADD CONSTRAINT "FK_tags_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );

    // --- monitor_tags (join) ---
    await queryRunner.query(
      `CREATE TABLE "monitor_tags" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "monitor_id" uuid NOT NULL,
        "tag_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_monitor_tags_monitor_tag" UNIQUE ("monitor_id", "tag_id"),
        CONSTRAINT "PK_monitor_tags" PRIMARY KEY ("id")
      )`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_monitor_tags_monitor_id" ON "monitor_tags" ("monitor_id")`
    );
    await queryRunner.query(`CREATE INDEX "IDX_monitor_tags_tag_id" ON "monitor_tags" ("tag_id")`);
    await queryRunner.query(
      `ALTER TABLE "monitor_tags" ADD CONSTRAINT "FK_monitor_tags_monitor" FOREIGN KEY ("monitor_id") REFERENCES "monitors"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "monitor_tags" ADD CONSTRAINT "FK_monitor_tags_tag" FOREIGN KEY ("tag_id") REFERENCES "tags"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );

    // --- backfill from monitors.tags text[] ---
    await queryRunner.query(
      `INSERT INTO "tags" ("workspace_id", "name")
       SELECT m."workspace_id", t.tag
       FROM "monitors" m CROSS JOIN LATERAL unnest(m."tags") AS t(tag)
       WHERE t.tag <> ''
       GROUP BY m."workspace_id", t.tag`
    );
    await queryRunner.query(
      `INSERT INTO "monitor_tags" ("monitor_id", "tag_id")
       SELECT m."id", tg."id"
       FROM "monitors" m
       CROSS JOIN LATERAL unnest(m."tags") AS t(tag)
       JOIN "tags" tg ON tg."workspace_id" = m."workspace_id" AND tg."name" = t.tag
       WHERE t.tag <> ''`
    );

    // --- drop the old inline array ---
    await queryRunner.query(`ALTER TABLE "monitors" DROP COLUMN "tags"`);

    // --- drop projects feature ---
    await queryRunner.query(`DROP TABLE "project_member_monitors"`);
    await queryRunner.query(`DROP TABLE "project_members"`);
    await queryRunner.query(`DROP TYPE "public"."project_members_role_enum"`);

    await queryRunner.query(
      `ALTER TABLE "monitors" DROP CONSTRAINT "FK_7fb539d16099baaa987162f3039"`
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_7fb539d16099baaa987162f303"`);
    await queryRunner.query(`ALTER TABLE "monitors" DROP COLUMN "project_id"`);
    await queryRunner.query(`DROP TABLE "projects"`);

    // --- drop the projects limit ---
    await queryRunner.query(`ALTER TABLE "workspace_limits" DROP COLUMN "max_projects"`);

    // --- strip the projectIds routing condition ---
    await queryRunner.query(
      `UPDATE "notification_rules" SET "conditions" = "conditions" - 'projectIds' WHERE "conditions" ? 'projectIds'`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // --- restore workspace_limits.max_projects ---
    await queryRunner.query(
      `ALTER TABLE "workspace_limits" ADD "max_projects" integer NOT NULL DEFAULT '3'`
    );

    // --- recreate projects (data is not restored) ---
    await queryRunner.query(
      `CREATE TABLE "projects" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "workspace_id" uuid NOT NULL,
        "created_by_id" uuid,
        "name" character varying NOT NULL,
        "slug" character varying NOT NULL,
        "description" text,
        CONSTRAINT "UQ_7eb9b48ce9e7d09c360b8550cb2" UNIQUE ("workspace_id", "slug"),
        CONSTRAINT "PK_6271df0a7aed1d6c0691ce6ac50" PRIMARY KEY ("id")
      )`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_af78b8fc6857fe0a10d1bb1699" ON "projects" ("workspace_id")`
    );
    await queryRunner.query(
      `ALTER TABLE "projects" ADD CONSTRAINT "FK_af78b8fc6857fe0a10d1bb1699e" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "projects" ADD CONSTRAINT "FK_c24760a4c22a838d6a8eb1fdc3a" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );

    // --- restore monitors.project_id (nullable, SET NULL) ---
    await queryRunner.query(`ALTER TABLE "monitors" ADD "project_id" uuid`);
    await queryRunner.query(
      `CREATE INDEX "IDX_7fb539d16099baaa987162f303" ON "monitors" ("project_id")`
    );
    await queryRunner.query(
      `ALTER TABLE "monitors" ADD CONSTRAINT "FK_7fb539d16099baaa987162f3039" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );

    // --- recreate project_members / project_member_monitors ---
    await queryRunner.query(
      `CREATE TYPE "public"."project_members_role_enum" AS ENUM('viewer', 'editor')`
    );
    await queryRunner.query(
      `CREATE TABLE "project_members" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "project_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "role" "public"."project_members_role_enum" NOT NULL DEFAULT 'viewer',
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_project_members_project_user" UNIQUE ("project_id", "user_id"),
        CONSTRAINT "PK_project_members" PRIMARY KEY ("id")
      )`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_project_members_project_id" ON "project_members" ("project_id")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_project_members_user_id" ON "project_members" ("user_id")`
    );
    await queryRunner.query(
      `ALTER TABLE "project_members" ADD CONSTRAINT "FK_project_members_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "project_members" ADD CONSTRAINT "FK_project_members_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `CREATE TABLE "project_member_monitors" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "project_member_id" uuid NOT NULL,
        "monitor_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_project_member_monitors_member_monitor" UNIQUE ("project_member_id", "monitor_id"),
        CONSTRAINT "PK_project_member_monitors" PRIMARY KEY ("id")
      )`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_project_member_monitors_member_id" ON "project_member_monitors" ("project_member_id")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_project_member_monitors_monitor_id" ON "project_member_monitors" ("monitor_id")`
    );
    await queryRunner.query(
      `ALTER TABLE "project_member_monitors" ADD CONSTRAINT "FK_project_member_monitors_member" FOREIGN KEY ("project_member_id") REFERENCES "project_members"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "project_member_monitors" ADD CONSTRAINT "FK_project_member_monitors_monitor" FOREIGN KEY ("monitor_id") REFERENCES "monitors"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );

    // --- restore monitors.tags text[] from monitor_tags ---
    await queryRunner.query(`ALTER TABLE "monitors" ADD "tags" text array NOT NULL DEFAULT '{}'`);
    await queryRunner.query(
      `UPDATE "monitors" m SET "tags" = COALESCE(agg.names, '{}')
       FROM (
         SELECT mt."monitor_id" AS monitor_id, array_agg(tg."name") AS names
         FROM "monitor_tags" mt JOIN "tags" tg ON tg."id" = mt."tag_id"
         GROUP BY mt."monitor_id"
       ) agg
       WHERE agg.monitor_id = m."id"`
    );

    // --- drop tags tables ---
    await queryRunner.query(`ALTER TABLE "monitor_tags" DROP CONSTRAINT "FK_monitor_tags_tag"`);
    await queryRunner.query(`ALTER TABLE "monitor_tags" DROP CONSTRAINT "FK_monitor_tags_monitor"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_monitor_tags_tag_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_monitor_tags_monitor_id"`);
    await queryRunner.query(`DROP TABLE "monitor_tags"`);
    await queryRunner.query(`ALTER TABLE "tags" DROP CONSTRAINT "FK_tags_workspace"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_tags_workspace_id"`);
    await queryRunner.query(`DROP TABLE "tags"`);
  }
}
