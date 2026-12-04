import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the team-messenger destinations — Google Chat, Mattermost, Rocket.Chat
 * and Zulip — to the notification channel enum.
 *
 * `ALTER TYPE ... ADD VALUE` is allowed inside a transaction on Postgres 12+;
 * what is not allowed is *using* the new value in that same transaction. None
 * of the statements below reference the new values, so running this inside
 * TypeORM's migration transaction is safe (same pattern as
 * AddNoteIncidentEvent1794040691248 and HeartbeatMonitors1794300000000).
 */
export class ChatNotificationChannels1794600000000 implements MigrationInterface {
  name = 'ChatNotificationChannels1794600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."notifications_channel_enum" ADD VALUE IF NOT EXISTS 'google_chat' AFTER 'teams'`
    );
    await queryRunner.query(
      `ALTER TYPE "public"."notifications_channel_enum" ADD VALUE IF NOT EXISTS 'mattermost' AFTER 'google_chat'`
    );
    await queryRunner.query(
      `ALTER TYPE "public"."notifications_channel_enum" ADD VALUE IF NOT EXISTS 'rocketchat' AFTER 'mattermost'`
    );
    await queryRunner.query(
      `ALTER TYPE "public"."notifications_channel_enum" ADD VALUE IF NOT EXISTS 'zulip' AFTER 'rocketchat'`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Postgres cannot drop a single enum value, so the type is rebuilt without
    // the four. Destinations on those channels cannot be represented by the old
    // type and would break the USING cast, so they go first; routing rules and
    // escalation tiers keep ids of deleted destinations the same way they do
    // after a destination is removed through the API.
    await queryRunner.query(
      `DELETE FROM "notifications" WHERE "channel"::text IN ('google_chat', 'mattermost', 'rocketchat', 'zulip')`
    );

    await queryRunner.query(
      `ALTER TYPE "public"."notifications_channel_enum" RENAME TO "notifications_channel_enum_old"`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."notifications_channel_enum" AS ENUM('email', 'telegram', 'slack', 'discord', 'teams', 'webhook', 'sms', 'pagerduty', 'opsgenie')`
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ALTER COLUMN "channel" TYPE "public"."notifications_channel_enum" USING "channel"::text::"public"."notifications_channel_enum"`
    );
    await queryRunner.query(`DROP TYPE "public"."notifications_channel_enum_old"`);
  }
}
