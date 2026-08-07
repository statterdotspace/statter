import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMonitorSslExpiresAt1785024000000 implements MigrationInterface {
  name = 'AddMonitorSslExpiresAt1785024000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "monitors" ADD COLUMN IF NOT EXISTS "ssl_expires_at" TIMESTAMPTZ`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "monitors" DROP COLUMN IF EXISTS "ssl_expires_at"`);
  }
}
