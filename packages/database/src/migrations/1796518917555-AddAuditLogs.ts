import { MigrationInterface, QueryRunner } from "typeorm";

export class AddAuditLogs1796518917555 implements MigrationInterface {
    name = 'AddAuditLogs1796518917555'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."audit_logs_user_type_enum" AS ENUM('user', 'api_key', 'system', 'sso')`);
        await queryRunner.query(`CREATE TABLE "audit_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "workspace_id" uuid NOT NULL, "user_type" "public"."audit_logs_user_type_enum" NOT NULL, "user_id" uuid, "user_email" character varying(255), "action" character varying(100) NOT NULL, "target_type" character varying(100), "target_id" character varying(255), "target_label" character varying(255), "metadata" jsonb, "ip" character varying(64), "user_agent" character varying(512), "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1bb179d048bbc581caa3b013439" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_audit_logs_workspace_user" ON "audit_logs" ("workspace_id", "user_id") `);
        await queryRunner.query(`CREATE INDEX "idx_audit_logs_workspace_action" ON "audit_logs" ("workspace_id", "action") `);
        await queryRunner.query(`CREATE INDEX "idx_audit_logs_workspace_created_at" ON "audit_logs" ("workspace_id", "created_at") `);
        await queryRunner.query(`ALTER TABLE "audit_logs" ADD CONSTRAINT "FK_e140f8ddef870ea93925f251f26" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "audit_logs" DROP CONSTRAINT "FK_e140f8ddef870ea93925f251f26"`);
        await queryRunner.query(`DROP INDEX "public"."idx_audit_logs_workspace_created_at"`);
        await queryRunner.query(`DROP INDEX "public"."idx_audit_logs_workspace_action"`);
        await queryRunner.query(`DROP INDEX "public"."idx_audit_logs_workspace_user"`);
        await queryRunner.query(`DROP TABLE "audit_logs"`);
        await queryRunner.query(`DROP TYPE "public"."audit_logs_user_type_enum"`);
    }

}
