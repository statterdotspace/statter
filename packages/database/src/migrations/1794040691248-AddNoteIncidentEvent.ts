import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNoteIncidentEvent1794040691248 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."incident_events_type_enum" ADD VALUE 'noted' AFTER 'commented'`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."incident_events_type_enum" RENAME TO "incident_events_type_enum_old"`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."incident_events_type_enum" AS ENUM('detected', 'notified', 'escalated', 'acknowledged', 'assigned', 'commented', 'severity_changed', 'resolved')`
    );
    await queryRunner.query(
      `ALTER TABLE "incident_events" ALTER COLUMN "type" TYPE "public"."incident_events_type_enum" USING "type"::text::"public"."incident_events_type_enum"`
    );
    await queryRunner.query(`DROP TYPE "public"."incident_events_type_enum_old"`);
  }
}
