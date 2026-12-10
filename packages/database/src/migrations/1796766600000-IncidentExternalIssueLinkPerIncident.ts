import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * One tracker issue may now follow several incidents (a flapping monitor's
 * new incident joins its still-open issue), each with its own link row, so
 * the earlier incident keeps its history. The issue is unique per incident
 * instead of globally; the old index stays for webhook lookups.
 */
export class IncidentExternalIssueLinkPerIncident1796766600000 implements MigrationInterface {
  name = 'IncidentExternalIssueLinkPerIncident1796766600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_450fba87beed93822cb48432a3"`);
    await queryRunner.query(
      `CREATE INDEX "IDX_450fba87beed93822cb48432a3" ON "incident_external_issues" ("provider", "connection_id", "external_id") `
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_d9671236e5498731535d5e7369" ON "incident_external_issues" ("incident_id", "connection_id", "external_id") `
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_d9671236e5498731535d5e7369"`);
    // Back to one link per issue: keep the oldest link of each reused issue.
    await queryRunner.query(
      `DELETE FROM "incident_external_issues" newer USING "incident_external_issues" older WHERE newer."provider" = older."provider" AND newer."connection_id" = older."connection_id" AND newer."external_id" = older."external_id" AND (newer."created_at", newer."id") > (older."created_at", older."id")`
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_450fba87beed93822cb48432a3"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_450fba87beed93822cb48432a3" ON "incident_external_issues" ("provider", "connection_id", "external_id") `
    );
  }
}
