import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMonitorDomain1785196800000 implements MigrationInterface {
  name = 'AddMonitorDomain1785196800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "monitors" ADD COLUMN IF NOT EXISTS "domain" varchar`);

    // Best-effort backfill: host → last two labels. Precise registrable-domain
    // extraction (tldts) runs on the next create/update of each monitor.
    await queryRunner.query(`
      UPDATE "monitors"
      SET "domain" = regexp_replace(
        regexp_replace("url", '^https?://([^/:?#]+).*$', '\\1'),
        '^.*?([^.]+\\.[^.]+)$', '\\1'
      )
      WHERE "url" IS NOT NULL AND "url" ~* '^https?://'
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_monitors_domain" ON "monitors" ("domain")`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_monitors_domain"`);
    await queryRunner.query(`ALTER TABLE "monitors" DROP COLUMN IF EXISTS "domain"`);
  }
}
