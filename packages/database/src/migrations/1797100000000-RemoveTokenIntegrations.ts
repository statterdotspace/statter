import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveTokenIntegrations1797100000000 implements MigrationInterface {
  name = 'RemoveTokenIntegrations1797100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "integration_connections" WHERE "settings"->>'authVariant' IS NULL OR "settings"->>'authVariant' = 'token'`
    );
    await queryRunner.query(
      `UPDATE "notification_rules" r SET "enabled" = CASE WHEN cardinality(r."notification_ids") = 0 AND NOT EXISTS (SELECT 1 FROM unnest(r."integration_target_ids") t WHERE EXISTS (SELECT 1 FROM "integration_targets" it WHERE it."id" = t)) THEN false ELSE r."enabled" END, "integration_target_ids" = ARRAY(SELECT u.t FROM unnest(r."integration_target_ids") WITH ORDINALITY AS u(t, pos) WHERE EXISTS (SELECT 1 FROM "integration_targets" it WHERE it."id" = u.t) ORDER BY u.pos) WHERE EXISTS (SELECT 1 FROM unnest(r."integration_target_ids") t WHERE NOT EXISTS (SELECT 1 FROM "integration_targets" it WHERE it."id" = t))`
    );
  }

  public async down(): Promise<void> {
    return Promise.resolve();
  }
}
