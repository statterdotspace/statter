import { MigrationInterface, QueryRunner } from 'typeorm';

export class Init1786110522679 implements MigrationInterface {
  name = 'Init1786110522679';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."invitations_role_enum" AS ENUM('owner', 'admin', 'member')`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."invitations_status_enum" AS ENUM('pending', 'accepted', 'declined', 'expired')`
    );
    await queryRunner.query(
      `CREATE TABLE "invitations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "workspace_id" uuid NOT NULL, "email" character varying NOT NULL, "invited_user_id" uuid, "invited_by_id" uuid NOT NULL, "role" "public"."invitations_role_enum" NOT NULL DEFAULT 'member', "token" character varying NOT NULL, "status" "public"."invitations_status_enum" NOT NULL DEFAULT 'pending', "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "responded_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_5dec98cfdfd562e4ad3648bbb07" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_37d2c3ed527014368be5302bde" ON "invitations" ("workspace_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_97ab59cb592c7cec109741b592" ON "invitations" ("email") `
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_e577dcf9bb6d084373ed399850" ON "invitations" ("token") `
    );
    await queryRunner.query(
      `CREATE TABLE "projects" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "workspace_id" uuid NOT NULL, "created_by_id" uuid, "name" character varying NOT NULL, "slug" character varying NOT NULL, "description" text, CONSTRAINT "UQ_7eb9b48ce9e7d09c360b8550cb2" UNIQUE ("workspace_id", "slug"), CONSTRAINT "PK_6271df0a7aed1d6c0691ce6ac50" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_af78b8fc6857fe0a10d1bb1699" ON "projects" ("workspace_id") `
    );
    await queryRunner.query(
      `CREATE TYPE "public"."workspaces_plan_enum" AS ENUM('free', 'pro', 'enterprise')`
    );
    await queryRunner.query(
      `CREATE TABLE "workspaces" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, "name" character varying(255) NOT NULL, "slug" character varying(255) NOT NULL, "logoUrl" character varying(255), "plan" "public"."workspaces_plan_enum" NOT NULL DEFAULT 'free', "max_members" integer NOT NULL DEFAULT '1', "max_projects" integer NOT NULL DEFAULT '3', "max_monitors" integer NOT NULL DEFAULT '10', "invite_code" character varying(255) NOT NULL, CONSTRAINT "PK_098656ae401f3e1a4586f47fd8e" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_3490e7111a16ee9302f3a0ea50" ON "workspaces" ("invite_code") `
    );
    await queryRunner.query(
      `CREATE TYPE "public"."workspace_members_role_enum" AS ENUM('owner', 'admin', 'member')`
    );
    await queryRunner.query(
      `CREATE TABLE "workspace_members" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "joined_at" TIMESTAMP NOT NULL DEFAULT now(), "workspace_id" uuid NOT NULL, "user_id" uuid NOT NULL, "role" "public"."workspace_members_role_enum" NOT NULL DEFAULT 'member', CONSTRAINT "PK_22ab43ac5865cd62769121d2bc4" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4a7c584ddfe855379598b5e20f" ON "workspace_members" ("workspace_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4e83431119fa585fc7aa8b817d" ON "workspace_members" ("user_id") `
    );
    await queryRunner.query(`CREATE TYPE "public"."users_role_enum" AS ENUM('ADMIN', 'USER')`);
    await queryRunner.query(
      `CREATE TYPE "public"."users_provider_enum" AS ENUM('EMAIL', 'GOOGLE', 'GITHUB', 'GITLAB')`
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, "email" character varying(255) NOT NULL, "passwordHash" character varying(255), "username" character varying(255) NOT NULL, "firstName" character varying(255) NOT NULL, "lastName" character varying(255), "avatar_url" character varying(255), "verified_at" TIMESTAMP WITH TIME ZONE, "is_two_factor_enabled" boolean NOT NULL DEFAULT false, "role" "public"."users_role_enum" NOT NULL DEFAULT 'USER', "provider" "public"."users_provider_enum" NOT NULL DEFAULT 'EMAIL', CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(`CREATE INDEX "IDX_97672ac88f789774dd47f7c8be" ON "users" ("email") `);
    await queryRunner.query(
      `CREATE TYPE "public"."monitors_type_enum" AS ENUM('http', 'https', 'tcp', 'ping', 'dns', 'ssl')`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."monitors_region_enum" AS ENUM('eu', 'ua', 'us', 'asia')`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."monitors_status_enum" AS ENUM('active', 'paused', 'disabled')`
    );
    await queryRunner.query(
      `CREATE TABLE "monitors" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "workspace_id" uuid NOT NULL, "project_id" uuid NOT NULL, "created_by_id" uuid, "name" character varying NOT NULL, "description" text, "url" character varying, "domain" character varying, "type" "public"."monitors_type_enum" NOT NULL, "config" jsonb, "region" "public"."monitors_region_enum" NOT NULL, "interval_seconds" integer NOT NULL DEFAULT '60', "timeout_ms" integer NOT NULL DEFAULT '10000', "expected_status" integer DEFAULT '200', "status" "public"."monitors_status_enum" NOT NULL DEFAULT 'active', "last_check_at" TIMESTAMP WITH TIME ZONE, "last_status" character varying, "last_latency_ms" integer, "ssl_expires_at" TIMESTAMP WITH TIME ZONE, "last_queued_at" TIMESTAMP WITH TIME ZONE, "degraded_threshold_ms" integer, "consecutive_failures" integer NOT NULL DEFAULT '0', "consecutive_successes" integer NOT NULL DEFAULT '0', "active_incident_id" uuid, "slo_target_pct" double precision NOT NULL DEFAULT '99.9', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_193902e2013887310490284cdbe" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f637e577591bc7381c9f9b98b7" ON "monitors" ("workspace_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7fb539d16099baaa987162f303" ON "monitors" ("project_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_860266140bfe5ad43df8ceddcc" ON "monitors" ("domain") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d62a55f2b18c8e520cea2cbb28" ON "monitors" ("region") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_6476032bc1ac72cdc852115d17" ON "monitors" ("status") `
    );
    await queryRunner.query(
      `CREATE TYPE "public"."checks_status_enum" AS ENUM('up', 'down', 'degraded', 'timeout')`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."checks_region_enum" AS ENUM('eu', 'ua', 'us', 'asia')`
    );
    await queryRunner.query(
      `CREATE TABLE "checks" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "checked_at" TIMESTAMP NOT NULL DEFAULT now(), "monitor_id" uuid NOT NULL, "status" "public"."checks_status_enum" NOT NULL, "status_code" integer, "latency_ms" integer, "region" "public"."checks_region_enum" NOT NULL, "response_size_bytes" integer, "error_message" text, CONSTRAINT "PK_5b78bc7432d3654a701ca5f35e5" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a7c1e013c013dd9ad19e62fa3f" ON "checks" ("monitor_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_29b9aa5d228cc64e40b13e3606" ON "checks" ("status") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c9f748c9d5fa7148f36ab6b2ce" ON "checks" ("region") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c1ad50e59f1c1854fd8d83f21b" ON "checks" ("monitor_id", "checked_at") `
    );
    await queryRunner.query(
      `CREATE TYPE "public"."notifications_channel_enum" AS ENUM('email', 'telegram', 'slack')`
    );
    await queryRunner.query(
      `CREATE TABLE "notifications" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "workspace_id" uuid NOT NULL, "channel" "public"."notifications_channel_enum" NOT NULL, "config" jsonb NOT NULL DEFAULT '{}', "enabled" boolean NOT NULL DEFAULT true, CONSTRAINT "UQ_0d80758e077ec6a5cd2bd6d4529" UNIQUE ("workspace_id", "channel"), CONSTRAINT "PK_6a72c3c0f683f6462415e653c3a" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."subscriptions_plan_enum" AS ENUM('free', 'pro', 'enterprise')`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."subscriptions_status_enum" AS ENUM('active', 'trialing', 'past_due', 'paused', 'canceled')`
    );
    await queryRunner.query(
      `CREATE TABLE "subscriptions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "workspace_id" uuid NOT NULL, "paddle_customer_id" character varying, "paddle_subscription_id" character varying, "paddle_price_id" character varying, "plan" "public"."subscriptions_plan_enum" NOT NULL DEFAULT 'free', "status" "public"."subscriptions_status_enum" NOT NULL DEFAULT 'active', "current_period_end" TIMESTAMP WITH TIME ZONE, "cancel_at_period_end" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "REL_c2976f4d947944d7cac1c98ecc" UNIQUE ("workspace_id"), CONSTRAINT "PK_a87248d73155605cf782be9ee5e" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_c2976f4d947944d7cac1c98ecc" ON "subscriptions" ("workspace_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d9609288fc7722142734bec829" ON "subscriptions" ("paddle_subscription_id") `
    );
    await queryRunner.query(
      `CREATE TYPE "public"."incidents_status_enum" AS ENUM('open', 'resolved')`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."incidents_cause_enum" AS ENUM('up', 'down', 'degraded', 'timeout')`
    );
    await queryRunner.query(
      `CREATE TABLE "incidents" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "monitor_id" uuid NOT NULL, "workspace_id" uuid NOT NULL, "status" "public"."incidents_status_enum" NOT NULL DEFAULT 'open', "cause" "public"."incidents_cause_enum" NOT NULL, "started_at" TIMESTAMP WITH TIME ZONE NOT NULL, "resolved_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_ccb34c01719889017e2246469f9" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_fc28fc30d8458756861ec6466e" ON "incidents" ("monitor_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_159418b4e46c5c153fa0b4e62f" ON "incidents" ("workspace_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7fe2ab6ee119cb844eeabf8f8b" ON "incidents" ("workspace_id", "status") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bd1ae15c047f40571c217af589" ON "incidents" ("monitor_id", "status") `
    );
    await queryRunner.query(
      `CREATE TABLE "maintenance_windows" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "workspace_id" uuid NOT NULL, "monitor_id" uuid, "created_by_id" uuid, "name" character varying NOT NULL, "description" text, "starts_at" TIMESTAMP WITH TIME ZONE NOT NULL, "ends_at" TIMESTAMP WITH TIME ZONE, "recurrence" character varying NOT NULL DEFAULT 'once', "recurrence_interval" integer NOT NULL DEFAULT '1', "recurrence_weekdays" integer array, "recurrence_month_day" integer, "start_time" character varying(5), "end_time" character varying(5), "timezone" character varying, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_c939ec0e19687a7d64b5e357d28" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_adf97ddc75a297c5eb18eef4d1" ON "maintenance_windows" ("workspace_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9f796f2c20db5c00acda2150da" ON "maintenance_windows" ("monitor_id", "starts_at") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ab079ab2772994750809bee4c6" ON "maintenance_windows" ("workspace_id", "starts_at") `
    );
    await queryRunner.query(
      `ALTER TABLE "invitations" ADD CONSTRAINT "FK_37d2c3ed527014368be5302bdec" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "invitations" ADD CONSTRAINT "FK_631b6b822be33dc5a0921719e84" FOREIGN KEY ("invited_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "invitations" ADD CONSTRAINT "FK_d4de0403dd012cf87b430af70ef" FOREIGN KEY ("invited_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "projects" ADD CONSTRAINT "FK_af78b8fc6857fe0a10d1bb1699e" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "projects" ADD CONSTRAINT "FK_c24760a4c22a838d6a8eb1fdc3a" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "workspace_members" ADD CONSTRAINT "FK_4a7c584ddfe855379598b5e20fd" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "workspace_members" ADD CONSTRAINT "FK_4e83431119fa585fc7aa8b817db" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "monitors" ADD CONSTRAINT "FK_f637e577591bc7381c9f9b98b7a" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "monitors" ADD CONSTRAINT "FK_7fb539d16099baaa987162f3039" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "monitors" ADD CONSTRAINT "FK_6b69006d81db1a3ce83533b14d2" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "checks" ADD CONSTRAINT "FK_a7c1e013c013dd9ad19e62fa3f3" FOREIGN KEY ("monitor_id") REFERENCES "monitors"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "FK_ff8a9bf1b558104a843964c01ec" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "subscriptions" ADD CONSTRAINT "FK_c2976f4d947944d7cac1c98ecc4" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "incidents" ADD CONSTRAINT "FK_fc28fc30d8458756861ec6466e4" FOREIGN KEY ("monitor_id") REFERENCES "monitors"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" ADD CONSTRAINT "FK_adf97ddc75a297c5eb18eef4d1c" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" ADD CONSTRAINT "FK_b939c6f49475606053107438ed2" FOREIGN KEY ("monitor_id") REFERENCES "monitors"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" ADD CONSTRAINT "FK_499e2b05cc1d5d6e19eb65e1f37" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" DROP CONSTRAINT "FK_499e2b05cc1d5d6e19eb65e1f37"`
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" DROP CONSTRAINT "FK_b939c6f49475606053107438ed2"`
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" DROP CONSTRAINT "FK_adf97ddc75a297c5eb18eef4d1c"`
    );
    await queryRunner.query(
      `ALTER TABLE "incidents" DROP CONSTRAINT "FK_fc28fc30d8458756861ec6466e4"`
    );
    await queryRunner.query(
      `ALTER TABLE "subscriptions" DROP CONSTRAINT "FK_c2976f4d947944d7cac1c98ecc4"`
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "FK_ff8a9bf1b558104a843964c01ec"`
    );
    await queryRunner.query(
      `ALTER TABLE "checks" DROP CONSTRAINT "FK_a7c1e013c013dd9ad19e62fa3f3"`
    );
    await queryRunner.query(
      `ALTER TABLE "monitors" DROP CONSTRAINT "FK_6b69006d81db1a3ce83533b14d2"`
    );
    await queryRunner.query(
      `ALTER TABLE "monitors" DROP CONSTRAINT "FK_7fb539d16099baaa987162f3039"`
    );
    await queryRunner.query(
      `ALTER TABLE "monitors" DROP CONSTRAINT "FK_f637e577591bc7381c9f9b98b7a"`
    );
    await queryRunner.query(
      `ALTER TABLE "workspace_members" DROP CONSTRAINT "FK_4e83431119fa585fc7aa8b817db"`
    );
    await queryRunner.query(
      `ALTER TABLE "workspace_members" DROP CONSTRAINT "FK_4a7c584ddfe855379598b5e20fd"`
    );
    await queryRunner.query(
      `ALTER TABLE "projects" DROP CONSTRAINT "FK_c24760a4c22a838d6a8eb1fdc3a"`
    );
    await queryRunner.query(
      `ALTER TABLE "projects" DROP CONSTRAINT "FK_af78b8fc6857fe0a10d1bb1699e"`
    );
    await queryRunner.query(
      `ALTER TABLE "invitations" DROP CONSTRAINT "FK_d4de0403dd012cf87b430af70ef"`
    );
    await queryRunner.query(
      `ALTER TABLE "invitations" DROP CONSTRAINT "FK_631b6b822be33dc5a0921719e84"`
    );
    await queryRunner.query(
      `ALTER TABLE "invitations" DROP CONSTRAINT "FK_37d2c3ed527014368be5302bdec"`
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_ab079ab2772994750809bee4c6"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_9f796f2c20db5c00acda2150da"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_adf97ddc75a297c5eb18eef4d1"`);
    await queryRunner.query(`DROP TABLE "maintenance_windows"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_bd1ae15c047f40571c217af589"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_7fe2ab6ee119cb844eeabf8f8b"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_159418b4e46c5c153fa0b4e62f"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_fc28fc30d8458756861ec6466e"`);
    await queryRunner.query(`DROP TABLE "incidents"`);
    await queryRunner.query(`DROP TYPE "public"."incidents_cause_enum"`);
    await queryRunner.query(`DROP TYPE "public"."incidents_status_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d9609288fc7722142734bec829"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_c2976f4d947944d7cac1c98ecc"`);
    await queryRunner.query(`DROP TABLE "subscriptions"`);
    await queryRunner.query(`DROP TYPE "public"."subscriptions_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."subscriptions_plan_enum"`);
    await queryRunner.query(`DROP TABLE "notifications"`);
    await queryRunner.query(`DROP TYPE "public"."notifications_channel_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_c1ad50e59f1c1854fd8d83f21b"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_c9f748c9d5fa7148f36ab6b2ce"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_29b9aa5d228cc64e40b13e3606"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a7c1e013c013dd9ad19e62fa3f"`);
    await queryRunner.query(`DROP TABLE "checks"`);
    await queryRunner.query(`DROP TYPE "public"."checks_region_enum"`);
    await queryRunner.query(`DROP TYPE "public"."checks_status_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_6476032bc1ac72cdc852115d17"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d62a55f2b18c8e520cea2cbb28"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_860266140bfe5ad43df8ceddcc"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_7fb539d16099baaa987162f303"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_f637e577591bc7381c9f9b98b7"`);
    await queryRunner.query(`DROP TABLE "monitors"`);
    await queryRunner.query(`DROP TYPE "public"."monitors_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."monitors_region_enum"`);
    await queryRunner.query(`DROP TYPE "public"."monitors_type_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_97672ac88f789774dd47f7c8be"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "public"."users_provider_enum"`);
    await queryRunner.query(`DROP TYPE "public"."users_role_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_4e83431119fa585fc7aa8b817d"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_4a7c584ddfe855379598b5e20f"`);
    await queryRunner.query(`DROP TABLE "workspace_members"`);
    await queryRunner.query(`DROP TYPE "public"."workspace_members_role_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_3490e7111a16ee9302f3a0ea50"`);
    await queryRunner.query(`DROP TABLE "workspaces"`);
    await queryRunner.query(`DROP TYPE "public"."workspaces_plan_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_af78b8fc6857fe0a10d1bb1699"`);
    await queryRunner.query(`DROP TABLE "projects"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_e577dcf9bb6d084373ed399850"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_97ab59cb592c7cec109741b592"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_37d2c3ed527014368be5302bde"`);
    await queryRunner.query(`DROP TABLE "invitations"`);
    await queryRunner.query(`DROP TYPE "public"."invitations_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."invitations_role_enum"`);
  }
}
