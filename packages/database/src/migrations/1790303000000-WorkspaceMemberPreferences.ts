import { MigrationInterface, QueryRunner } from 'typeorm';

export class WorkspaceMemberPreferences1790303000000 implements MigrationInterface {
  name = 'WorkspaceMemberPreferences1790303000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "workspace_members" ADD "preferences" jsonb`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "workspace_members" DROP COLUMN "preferences"`);
  }
}
