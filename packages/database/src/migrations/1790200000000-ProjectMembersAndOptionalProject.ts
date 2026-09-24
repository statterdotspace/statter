import { MigrationInterface, QueryRunner } from 'typeorm';

export class ProjectMembersAndOptionalProject1790200000000 implements MigrationInterface {
  name = 'ProjectMembersAndOptionalProject1790200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // --- monitors.project_id becomes optional (grouping, not a requirement) ---
    // Deleting a project now detaches its monitors instead of deleting them.
    await queryRunner.query(
      `ALTER TABLE "monitors" DROP CONSTRAINT "FK_7fb539d16099baaa987162f3039"`
    );
    await queryRunner.query(`ALTER TABLE "monitors" ALTER COLUMN "project_id" DROP NOT NULL`);
    await queryRunner.query(
      `ALTER TABLE "monitors" ADD CONSTRAINT "FK_7fb539d16099baaa987162f3039" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );

    // --- project_members ---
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

    // --- project_member_monitors (per-member monitor scope) ---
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
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "project_member_monitors" DROP CONSTRAINT "FK_project_member_monitors_monitor"`
    );
    await queryRunner.query(
      `ALTER TABLE "project_member_monitors" DROP CONSTRAINT "FK_project_member_monitors_member"`
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_project_member_monitors_monitor_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_project_member_monitors_member_id"`);
    await queryRunner.query(`DROP TABLE "project_member_monitors"`);

    await queryRunner.query(
      `ALTER TABLE "project_members" DROP CONSTRAINT "FK_project_members_user"`
    );
    await queryRunner.query(
      `ALTER TABLE "project_members" DROP CONSTRAINT "FK_project_members_project"`
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_project_members_user_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_project_members_project_id"`);
    await queryRunner.query(`DROP TABLE "project_members"`);
    await queryRunner.query(`DROP TYPE "public"."project_members_role_enum"`);

    // --- restore monitors.project_id as required (CASCADE) ---
    // NOTE: rows with a NULL project_id must be reassigned before this runs.
    await queryRunner.query(
      `ALTER TABLE "monitors" DROP CONSTRAINT "FK_7fb539d16099baaa987162f3039"`
    );
    await queryRunner.query(`ALTER TABLE "monitors" ALTER COLUMN "project_id" SET NOT NULL`);
    await queryRunner.query(
      `ALTER TABLE "monitors" ADD CONSTRAINT "FK_7fb539d16099baaa987162f3039" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
  }
}
