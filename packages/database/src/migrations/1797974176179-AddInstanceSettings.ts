import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddInstanceSettings1797974176179 implements MigrationInterface {
  name = 'AddInstanceSettings1797974176179';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "instance_settings" ("id" smallint NOT NULL DEFAULT '1', "registration_open" boolean NOT NULL DEFAULT false, "mail_driver" character varying(16) NOT NULL DEFAULT 'log', "mail_from_email" character varying(254), "mail_smtp_host" character varying(255), "mail_smtp_port" integer NOT NULL DEFAULT '587', "mail_smtp_secure" boolean NOT NULL DEFAULT false, "mail_smtp_require_tls" boolean NOT NULL DEFAULT true, "mail_smtp_user" character varying(255), "mail_smtp_password_enc" text, "mail_resend_api_key_enc" text, "oauth_google_enabled" boolean NOT NULL DEFAULT false, "oauth_google_client_id" character varying(255), "oauth_google_client_secret_enc" text, "oauth_google_redirect_uri" character varying(2048), "oauth_github_enabled" boolean NOT NULL DEFAULT false, "oauth_github_client_id" character varying(255), "oauth_github_client_secret_enc" text, "oauth_github_redirect_uri" character varying(2048), "updated_by_user_id" uuid, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "CHK_instance_settings_mail_smtp_port" CHECK ("mail_smtp_port" BETWEEN 1 AND 65535), CONSTRAINT "CHK_instance_settings_mail_driver" CHECK ("mail_driver" IN ('resend', 'smtp', 'log')), CONSTRAINT "CHK_instance_settings_singleton" CHECK ("id" = 1), CONSTRAINT "PK_eb2567a5e4188cd54689e1d79ef" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `ALTER TABLE "instance_settings" ADD CONSTRAINT "FK_0a93ecc8ec78e29aee6345fc30b" FOREIGN KEY ("updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "instance_settings" DROP CONSTRAINT "FK_0a93ecc8ec78e29aee6345fc30b"`
    );
    await queryRunner.query(`DROP TABLE "instance_settings"`);
  }
}
