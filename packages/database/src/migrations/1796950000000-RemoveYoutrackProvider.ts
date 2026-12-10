import { MigrationInterface, QueryRunner } from 'typeorm';

const ENUMS = [
  { type: 'integration_connections_provider_enum', table: 'integration_connections' },
  { type: 'incident_external_issues_provider_enum', table: 'incident_external_issues' },
];

export class RemoveYoutrackProvider1796950000000 implements MigrationInterface {
  name = 'RemoveYoutrackProvider1796950000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "integration_connections" WHERE "provider"::text = 'youtrack'`
    );
    await queryRunner.query(
      `DELETE FROM "incident_external_issues" WHERE "provider"::text = 'youtrack'`
    );

    for (const { type, table } of ENUMS) {
      await queryRunner.query(`ALTER TYPE "public"."${type}" RENAME TO "${type}_old"`);
      await queryRunner.query(
        `CREATE TYPE "public"."${type}" AS ENUM('github', 'gitlab', 'jira', 'linear')`
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "provider" TYPE "public"."${type}" USING "provider"::text::"public"."${type}"`
      );
      await queryRunner.query(`DROP TYPE "public"."${type}_old"`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const { type, table } of ENUMS) {
      await queryRunner.query(`ALTER TYPE "public"."${type}" RENAME TO "${type}_old"`);
      await queryRunner.query(
        `CREATE TYPE "public"."${type}" AS ENUM('github', 'gitlab', 'jira', 'youtrack', 'linear')`
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "provider" TYPE "public"."${type}" USING "provider"::text::"public"."${type}"`
      );
      await queryRunner.query(`DROP TYPE "public"."${type}_old"`);
    }
  }
}
