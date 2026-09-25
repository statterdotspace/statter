import { MigrationInterface, QueryRunner } from 'typeorm';

export class MonitorParentRelationships1790301000000 implements MigrationInterface {
  name = 'MonitorParentRelationships1790301000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "monitors" ADD "parent_id" uuid`);
    await queryRunner.query(`CREATE INDEX "IDX_monitors_parent_id" ON "monitors" ("parent_id")`);
    await queryRunner.query(
      `ALTER TABLE "monitors" ADD CONSTRAINT "FK_monitors_parent" FOREIGN KEY ("parent_id") REFERENCES "monitors"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "monitors" DROP CONSTRAINT "FK_monitors_parent"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_monitors_parent_id"`);
    await queryRunner.query(`ALTER TABLE "monitors" DROP COLUMN "parent_id"`);
  }
}
