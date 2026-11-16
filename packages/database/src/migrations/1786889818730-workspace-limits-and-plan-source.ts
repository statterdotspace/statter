import { MigrationInterface, QueryRunner } from 'typeorm';

export class WorkspaceLimitsAndPlanSource1786889818730 implements MigrationInterface {
  name = 'WorkspaceLimitsAndPlanSource1786889818730';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "workspace_limits" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "workspace_id" uuid NOT NULL, "max_members" integer NOT NULL DEFAULT '1', "max_projects" integer NOT NULL DEFAULT '3', "max_monitors" integer NOT NULL DEFAULT '5', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "REL_f3c92a5df475ffb505948216a8" UNIQUE ("workspace_id"), CONSTRAINT "PK_755ab6caa74abdd75c2b499b096" PRIMARY KEY ("id"))`
    );
    // Seed one row per workspace from its current ceilings before the
    // source columns are dropped, so no allowance changes on deploy.
    await queryRunner.query(
      `INSERT INTO "workspace_limits" ("workspace_id", "max_members", "max_projects", "max_monitors") SELECT "id", "max_members", "max_projects", "max_monitors" FROM "workspaces"`
    );
    await queryRunner.query(`ALTER TABLE "workspaces" DROP COLUMN "plan"`);
    await queryRunner.query(`DROP TYPE "public"."workspaces_plan_enum"`);
    await queryRunner.query(`ALTER TABLE "workspaces" DROP COLUMN "max_members"`);
    await queryRunner.query(`ALTER TABLE "workspaces" DROP COLUMN "max_projects"`);
    await queryRunner.query(`ALTER TABLE "workspaces" DROP COLUMN "max_monitors"`);
    await queryRunner.query(
      `ALTER TABLE "workspace_limits" ADD CONSTRAINT "FK_f3c92a5df475ffb505948216a8c" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "workspace_limits" DROP CONSTRAINT "FK_f3c92a5df475ffb505948216a8c"`
    );
    await queryRunner.query(
      `ALTER TABLE "workspaces" ADD "max_monitors" integer NOT NULL DEFAULT '5'`
    );
    await queryRunner.query(
      `ALTER TABLE "workspaces" ADD "max_projects" integer NOT NULL DEFAULT '3'`
    );
    await queryRunner.query(
      `ALTER TABLE "workspaces" ADD "max_members" integer NOT NULL DEFAULT '1'`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."workspaces_plan_enum" AS ENUM('free', 'premium', 'business', 'enterprise')`
    );
    await queryRunner.query(
      `ALTER TABLE "workspaces" ADD "plan" "public"."workspaces_plan_enum" NOT NULL DEFAULT 'free'`
    );
    // Restore the dropped values: ceilings from the table, plan from the subscription.
    await queryRunner.query(
      `UPDATE "workspaces" w SET "max_members" = l."max_members", "max_projects" = l."max_projects", "max_monitors" = l."max_monitors" FROM "workspace_limits" l WHERE l."workspace_id" = w."id"`
    );
    await queryRunner.query(
      `UPDATE "workspaces" w SET "plan" = (s."plan"::text)::"public"."workspaces_plan_enum" FROM "subscriptions" s WHERE s."workspace_id" = w."id"`
    );
    await queryRunner.query(`DROP TABLE "workspace_limits"`);
  }
}
