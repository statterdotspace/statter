import { MigrationInterface, QueryRunner } from "typeorm";

export class Init1786108686611 implements MigrationInterface {
    name = 'Init1786108686611'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "notifications" DROP CONSTRAINT "FK_eb4f6e3215468a2abe4897de6ba"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_monitors_domain"`);
        await queryRunner.query(`ALTER TABLE "notifications" DROP CONSTRAINT "UQ_31df9f9d7961701e8fed1300a49"`);
        await queryRunner.query(`ALTER TYPE "public"."workspace_integrations_channel_enum" RENAME TO "workspace_integrations_channel_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."notifications_channel_enum" AS ENUM('email', 'telegram', 'slack')`);
        await queryRunner.query(`ALTER TABLE "notifications" ALTER COLUMN "channel" TYPE "public"."notifications_channel_enum" USING "channel"::"text"::"public"."notifications_channel_enum"`);
        await queryRunner.query(`DROP TYPE "public"."workspace_integrations_channel_enum_old"`);
        await queryRunner.query(`CREATE INDEX "IDX_860266140bfe5ad43df8ceddcc" ON "monitors" ("domain") `);
        await queryRunner.query(`ALTER TABLE "notifications" ADD CONSTRAINT "UQ_0d80758e077ec6a5cd2bd6d4529" UNIQUE ("workspace_id", "channel")`);
        await queryRunner.query(`ALTER TABLE "notifications" ADD CONSTRAINT "FK_ff8a9bf1b558104a843964c01ec" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "notifications" DROP CONSTRAINT "FK_ff8a9bf1b558104a843964c01ec"`);
        await queryRunner.query(`ALTER TABLE "notifications" DROP CONSTRAINT "UQ_0d80758e077ec6a5cd2bd6d4529"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_860266140bfe5ad43df8ceddcc"`);
        await queryRunner.query(`CREATE TYPE "public"."workspace_integrations_channel_enum_old" AS ENUM('email', 'telegram', 'slack')`);
        await queryRunner.query(`ALTER TABLE "notifications" ALTER COLUMN "channel" TYPE "public"."workspace_integrations_channel_enum_old" USING "channel"::"text"::"public"."workspace_integrations_channel_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."notifications_channel_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."workspace_integrations_channel_enum_old" RENAME TO "workspace_integrations_channel_enum"`);
        await queryRunner.query(`ALTER TABLE "notifications" ADD CONSTRAINT "UQ_31df9f9d7961701e8fed1300a49" UNIQUE ("channel", "workspace_id")`);
        await queryRunner.query(`CREATE INDEX "IDX_monitors_domain" ON "monitors" ("domain") `);
        await queryRunner.query(`ALTER TABLE "notifications" ADD CONSTRAINT "FK_eb4f6e3215468a2abe4897de6ba" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

}
