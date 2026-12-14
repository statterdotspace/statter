import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddInstanceLicense1797200000000 implements MigrationInterface {
  name = 'AddInstanceLicense1797200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "instance_license" ("id" smallint NOT NULL DEFAULT 1, "instance_id" uuid NOT NULL, "license_token" text, "license_fingerprint" character varying(16), "activated_at" TIMESTAMP WITH TIME ZONE, "activated_by_user_id" uuid, "last_validated_at" TIMESTAMP WITH TIME ZONE, "last_validation_error" character varying(32), "revoked_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "CHK_instance_license_singleton" CHECK ("id" = 1), CONSTRAINT "PK_instance_license_id" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `ALTER TABLE "instance_license" ADD CONSTRAINT "FK_instance_license_activated_by_user_id" FOREIGN KEY ("activated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "instance_license" DROP CONSTRAINT "FK_instance_license_activated_by_user_id"`
    );
    await queryRunner.query(`DROP TABLE "instance_license"`);
  }
}
