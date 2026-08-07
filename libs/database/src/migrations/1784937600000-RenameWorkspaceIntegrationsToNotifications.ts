import { MigrationInterface, QueryRunner } from 'typeorm';

export class RenameWorkspaceIntegrationsToNotifications1784937600000
  implements MigrationInterface
{
  name = 'RenameWorkspaceIntegrationsToNotifications1784937600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "workspace_integrations" RENAME TO "notifications"`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notifications" RENAME TO "workspace_integrations"`
    );
  }
}
