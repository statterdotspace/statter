import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the incident-management destinations that page by alias — Splunk
 * On-Call, Squadcast and Rootly — to the notification channel enum. They join
 * PagerDuty and Opsgenie: all five open an alert keyed by the incident id and
 * close that same alert when Statter resolves it.
 *
 * `ALTER TYPE ... ADD VALUE` is allowed inside a transaction on Postgres 12+
 * as long as the new value is not *used* in the same transaction, which it is
 * not here. Same pattern as ChatNotificationChannels1794600000000.
 */
export class OnCallNotificationChannels1794700000000 implements MigrationInterface {
  name = 'OnCallNotificationChannels1794700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."notifications_channel_enum" ADD VALUE IF NOT EXISTS 'splunk_oncall' AFTER 'opsgenie'`
    );
    await queryRunner.query(
      `ALTER TYPE "public"."notifications_channel_enum" ADD VALUE IF NOT EXISTS 'squadcast' AFTER 'splunk_oncall'`
    );
    await queryRunner.query(
      `ALTER TYPE "public"."notifications_channel_enum" ADD VALUE IF NOT EXISTS 'rootly' AFTER 'squadcast'`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Postgres cannot drop a single enum value, so the type is rebuilt without
    // the three. Destinations on those channels cannot be represented by the
    // old type and would break the USING cast, so they go first.
    await queryRunner.query(
      `DELETE FROM "notifications" WHERE "channel"::text IN ('splunk_oncall', 'squadcast', 'rootly')`
    );

    await queryRunner.query(
      `ALTER TYPE "public"."notifications_channel_enum" RENAME TO "notifications_channel_enum_old"`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."notifications_channel_enum" AS ENUM('email', 'telegram', 'slack', 'discord', 'teams', 'google_chat', 'mattermost', 'rocketchat', 'zulip', 'webhook', 'sms', 'pagerduty', 'opsgenie')`
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ALTER COLUMN "channel" TYPE "public"."notifications_channel_enum" USING "channel"::text::"public"."notifications_channel_enum"`
    );
    await queryRunner.query(`DROP TYPE "public"."notifications_channel_enum_old"`);
  }
}
