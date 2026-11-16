import { MigrationInterface, QueryRunner } from 'typeorm';

export class StatusPages1786795388644 implements MigrationInterface {
  name = 'StatusPages1786795388644';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "status_page_components" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "status_page_id" uuid NOT NULL, "group_id" uuid, "monitor_id" uuid, "name" character varying(255) NOT NULL, "description" text, "position" integer NOT NULL DEFAULT '0', "show_uptime" boolean NOT NULL DEFAULT true, "is_visible" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_610fb9d661a2a7dfd1ac1e58b37" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_778dd3b439e31ea26932a8c182" ON "status_page_components" ("status_page_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_5a895f564edadd2d580e040c15" ON "status_page_components" ("group_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bd3304eb7e2a0736661a32ddf5" ON "status_page_components" ("monitor_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3fd73d5b2ce25271e19dd9b8d7" ON "status_page_components" ("status_page_id", "position") `
    );
    await queryRunner.query(
      `CREATE TABLE "status_page_groups" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "status_page_id" uuid NOT NULL, "name" character varying(255) NOT NULL, "description" text, "position" integer NOT NULL DEFAULT '0', "collapsed_by_default" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_c6fc56eb68c2cea71fd1a45d5e9" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_76c2a6634a82e51819fe11ccb3" ON "status_page_groups" ("status_page_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_22a4c73854ead2bb9cfebf1bda" ON "status_page_groups" ("status_page_id", "position") `
    );
    await queryRunner.query(
      `CREATE TYPE "public"."status_pages_domain_status_enum" AS ENUM('none', 'pending', 'verifying', 'active', 'failed')`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."status_pages_layout_enum" AS ENUM('simple', 'cards', 'compact')`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."status_pages_default_theme_enum" AS ENUM('light', 'dark', 'system')`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."status_pages_visibility_enum" AS ENUM('public', 'password', 'ip_restricted')`
    );
    await queryRunner.query(
      `CREATE TABLE "status_pages" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "workspace_id" uuid NOT NULL, "created_by_id" uuid, "name" character varying(255) NOT NULL, "slug" character varying(255) NOT NULL, "headline" character varying(255), "description" text, "is_published" boolean NOT NULL DEFAULT false, "custom_domain" character varying(255), "domain_status" "public"."status_pages_domain_status_enum" NOT NULL DEFAULT 'none', "domain_verification_token" character varying(128), "domain_verified_at" TIMESTAMP WITH TIME ZONE, "domain_last_checked_at" TIMESTAMP WITH TIME ZONE, "domain_error" text, "logo_url" character varying(512), "favicon_url" character varying(512), "brand_color" character varying(9), "accent_color" character varying(9), "layout" "public"."status_pages_layout_enum" NOT NULL DEFAULT 'simple', "default_theme" "public"."status_pages_default_theme_enum" NOT NULL DEFAULT 'system', "theme_toggle_enabled" boolean NOT NULL DEFAULT true, "custom_css" text, "hide_branding" boolean NOT NULL DEFAULT false, "visibility" "public"."status_pages_visibility_enum" NOT NULL DEFAULT 'public', "password_hash" character varying(255), "ip_allowlist" text array, "history_days" integer NOT NULL DEFAULT '90', "show_uptime_pct" boolean NOT NULL DEFAULT true, "show_latency_chart" boolean NOT NULL DEFAULT false, "timezone" character varying(64) NOT NULL DEFAULT 'UTC', "support_url" character varying(512), "contact_email" character varying(255), "subscriptions_enabled" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, CONSTRAINT "UQ_b90df425807ed6110abb79e3fa3" UNIQUE ("workspace_id", "slug"), CONSTRAINT "PK_360e97c9c5ba8a8f5ca88315028" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_78287a3c1e769b2b1c29238c06" ON "status_pages" ("workspace_id") `
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_250dbd86b366571a497ebcea91" ON "status_pages" ("slug") `
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_882847e621b8e25b0161951449" ON "status_pages" ("custom_domain") WHERE "custom_domain" IS NOT NULL`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."status_page_incident_updates_status_enum" AS ENUM('investigating', 'identified', 'monitoring', 'resolved')`
    );
    await queryRunner.query(
      `CREATE TABLE "status_page_incident_updates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "incident_id" uuid NOT NULL, "created_by_id" uuid, "status" "public"."status_page_incident_updates_status_enum" NOT NULL, "body" text NOT NULL, "notify_subscribers" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_c28bfde5f7ce4df2dbdf38fd813" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d4ecaa62f32e64a7cf1b7830f7" ON "status_page_incident_updates" ("incident_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e1483fee2d73910c8252692396" ON "status_page_incident_updates" ("incident_id", "created_at") `
    );
    await queryRunner.query(
      `CREATE TYPE "public"."status_page_incidents_status_enum" AS ENUM('investigating', 'identified', 'monitoring', 'resolved')`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."status_page_incidents_impact_enum" AS ENUM('none', 'minor', 'major', 'critical')`
    );
    await queryRunner.query(
      `CREATE TABLE "status_page_incidents" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "status_page_id" uuid NOT NULL, "workspace_id" uuid NOT NULL, "created_by_id" uuid, "source_incident_id" uuid, "title" character varying(255) NOT NULL, "status" "public"."status_page_incidents_status_enum" NOT NULL DEFAULT 'investigating', "impact" "public"."status_page_incidents_impact_enum" NOT NULL DEFAULT 'minor', "started_at" TIMESTAMP WITH TIME ZONE NOT NULL, "resolved_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_ac7ef38685880769ca44265f477" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d86f3d1ded56f77afe2ee00b48" ON "status_page_incidents" ("status_page_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_363ed467426c0c67797023b5e6" ON "status_page_incidents" ("workspace_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0d0c7718964ca3fdc9d13b7ffd" ON "status_page_incidents" ("status") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_92c16b82526c224745fd3c72fe" ON "status_page_incidents" ("status_page_id", "started_at") `
    );
    await queryRunner.query(
      `CREATE TYPE "public"."status_page_subscribers_channel_enum" AS ENUM('email', 'slack', 'telegram')`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."status_page_subscribers_status_enum" AS ENUM('pending', 'confirmed', 'unsubscribed')`
    );
    await queryRunner.query(
      `CREATE TABLE "status_page_subscribers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "status_page_id" uuid NOT NULL, "channel" "public"."status_page_subscribers_channel_enum" NOT NULL, "target" character varying(512) NOT NULL, "status" "public"."status_page_subscribers_status_enum" NOT NULL DEFAULT 'pending', "component_ids" uuid array, "confirmation_token" character varying(128) NOT NULL, "unsubscribe_token" character varying(128) NOT NULL, "confirmed_at" TIMESTAMP WITH TIME ZONE, "unsubscribed_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_4003dfab2854e745986f13f9c42" UNIQUE ("status_page_id", "channel", "target"), CONSTRAINT "PK_2859405b480e50ce9bc4b43da9a" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_fc6e86120442062c02d5fb7420" ON "status_page_subscribers" ("status_page_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9664a9f282371e7e6f399fae91" ON "status_page_subscribers" ("status") `
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_1db4ab77bf577c4bb58c2a638f" ON "status_page_subscribers" ("confirmation_token") `
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_4b3065c73e5e8ef500a7b5d887" ON "status_page_subscribers" ("unsubscribe_token") `
    );
    await queryRunner.query(
      `CREATE TABLE "status_page_incident_components" ("incident_id" uuid NOT NULL, "component_id" uuid NOT NULL, CONSTRAINT "PK_e2121cebec584efcd4fd4f49ca3" PRIMARY KEY ("incident_id", "component_id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b763fdbf333ab4f48bba2a2481" ON "status_page_incident_components" ("incident_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a45d82201b568d5c3f84844230" ON "status_page_incident_components" ("component_id") `
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" ADD "publish_to_status_pages" boolean NOT NULL DEFAULT true`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_components" ADD CONSTRAINT "FK_778dd3b439e31ea26932a8c1822" FOREIGN KEY ("status_page_id") REFERENCES "status_pages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_components" ADD CONSTRAINT "FK_5a895f564edadd2d580e040c158" FOREIGN KEY ("group_id") REFERENCES "status_page_groups"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_components" ADD CONSTRAINT "FK_bd3304eb7e2a0736661a32ddf5d" FOREIGN KEY ("monitor_id") REFERENCES "monitors"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_groups" ADD CONSTRAINT "FK_76c2a6634a82e51819fe11ccb3a" FOREIGN KEY ("status_page_id") REFERENCES "status_pages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "status_pages" ADD CONSTRAINT "FK_78287a3c1e769b2b1c29238c065" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "status_pages" ADD CONSTRAINT "FK_40a7f4635ed20fc9b9568adaeaa" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_incident_updates" ADD CONSTRAINT "FK_d4ecaa62f32e64a7cf1b7830f74" FOREIGN KEY ("incident_id") REFERENCES "status_page_incidents"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_incident_updates" ADD CONSTRAINT "FK_4288a2661911e1083b8949aa74e" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_incidents" ADD CONSTRAINT "FK_d86f3d1ded56f77afe2ee00b486" FOREIGN KEY ("status_page_id") REFERENCES "status_pages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_incidents" ADD CONSTRAINT "FK_01ff0ff3a4ae78806de092be6c6" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_incidents" ADD CONSTRAINT "FK_df790ad8fc787f48b2603dc6193" FOREIGN KEY ("source_incident_id") REFERENCES "incidents"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_subscribers" ADD CONSTRAINT "FK_fc6e86120442062c02d5fb74208" FOREIGN KEY ("status_page_id") REFERENCES "status_pages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_incident_components" ADD CONSTRAINT "FK_b763fdbf333ab4f48bba2a24817" FOREIGN KEY ("incident_id") REFERENCES "status_page_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_incident_components" ADD CONSTRAINT "FK_a45d82201b568d5c3f848442305" FOREIGN KEY ("component_id") REFERENCES "status_page_components"("id") ON DELETE CASCADE ON UPDATE CASCADE`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "status_page_incident_components" DROP CONSTRAINT "FK_a45d82201b568d5c3f848442305"`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_incident_components" DROP CONSTRAINT "FK_b763fdbf333ab4f48bba2a24817"`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_subscribers" DROP CONSTRAINT "FK_fc6e86120442062c02d5fb74208"`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_incidents" DROP CONSTRAINT "FK_df790ad8fc787f48b2603dc6193"`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_incidents" DROP CONSTRAINT "FK_01ff0ff3a4ae78806de092be6c6"`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_incidents" DROP CONSTRAINT "FK_d86f3d1ded56f77afe2ee00b486"`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_incident_updates" DROP CONSTRAINT "FK_4288a2661911e1083b8949aa74e"`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_incident_updates" DROP CONSTRAINT "FK_d4ecaa62f32e64a7cf1b7830f74"`
    );
    await queryRunner.query(
      `ALTER TABLE "status_pages" DROP CONSTRAINT "FK_40a7f4635ed20fc9b9568adaeaa"`
    );
    await queryRunner.query(
      `ALTER TABLE "status_pages" DROP CONSTRAINT "FK_78287a3c1e769b2b1c29238c065"`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_groups" DROP CONSTRAINT "FK_76c2a6634a82e51819fe11ccb3a"`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_components" DROP CONSTRAINT "FK_bd3304eb7e2a0736661a32ddf5d"`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_components" DROP CONSTRAINT "FK_5a895f564edadd2d580e040c158"`
    );
    await queryRunner.query(
      `ALTER TABLE "status_page_components" DROP CONSTRAINT "FK_778dd3b439e31ea26932a8c1822"`
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" DROP COLUMN "publish_to_status_pages"`
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_a45d82201b568d5c3f84844230"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_b763fdbf333ab4f48bba2a2481"`);
    await queryRunner.query(`DROP TABLE "status_page_incident_components"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_4b3065c73e5e8ef500a7b5d887"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_1db4ab77bf577c4bb58c2a638f"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_9664a9f282371e7e6f399fae91"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_fc6e86120442062c02d5fb7420"`);
    await queryRunner.query(`DROP TABLE "status_page_subscribers"`);
    await queryRunner.query(`DROP TYPE "public"."status_page_subscribers_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."status_page_subscribers_channel_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_92c16b82526c224745fd3c72fe"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_0d0c7718964ca3fdc9d13b7ffd"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_363ed467426c0c67797023b5e6"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d86f3d1ded56f77afe2ee00b48"`);
    await queryRunner.query(`DROP TABLE "status_page_incidents"`);
    await queryRunner.query(`DROP TYPE "public"."status_page_incidents_impact_enum"`);
    await queryRunner.query(`DROP TYPE "public"."status_page_incidents_status_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_e1483fee2d73910c8252692396"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d4ecaa62f32e64a7cf1b7830f7"`);
    await queryRunner.query(`DROP TABLE "status_page_incident_updates"`);
    await queryRunner.query(`DROP TYPE "public"."status_page_incident_updates_status_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_882847e621b8e25b0161951449"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_250dbd86b366571a497ebcea91"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_78287a3c1e769b2b1c29238c06"`);
    await queryRunner.query(`DROP TABLE "status_pages"`);
    await queryRunner.query(`DROP TYPE "public"."status_pages_visibility_enum"`);
    await queryRunner.query(`DROP TYPE "public"."status_pages_default_theme_enum"`);
    await queryRunner.query(`DROP TYPE "public"."status_pages_layout_enum"`);
    await queryRunner.query(`DROP TYPE "public"."status_pages_domain_status_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_22a4c73854ead2bb9cfebf1bda"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_76c2a6634a82e51819fe11ccb3"`);
    await queryRunner.query(`DROP TABLE "status_page_groups"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_3fd73d5b2ce25271e19dd9b8d7"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_bd3304eb7e2a0736661a32ddf5"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_5a895f564edadd2d580e040c15"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_778dd3b439e31ea26932a8c182"`);
    await queryRunner.query(`DROP TABLE "status_page_components"`);
  }
}
