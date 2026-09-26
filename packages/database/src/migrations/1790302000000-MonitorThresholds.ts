import { MigrationInterface, QueryRunner } from 'typeorm';

export class MonitorThresholds1790302000000 implements MigrationInterface {
  name = 'MonitorThresholds1790302000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "monitors" ADD "failure_threshold" integer NOT NULL DEFAULT '3'`
    );
    await queryRunner.query(
      `ALTER TABLE "monitors" ADD "recovery_threshold" integer NOT NULL DEFAULT '3'`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "monitors" DROP COLUMN "recovery_threshold"`);
    await queryRunner.query(`ALTER TABLE "monitors" DROP COLUMN "failure_threshold"`);
  }
}
