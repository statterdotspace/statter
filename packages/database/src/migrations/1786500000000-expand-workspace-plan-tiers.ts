import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Splits the old three-tier plan ladder into the four tiers the pricing page
 * sells: free / premium / business / enterprise.
 *
 * Existing rows are remapped by price point rather than by name — the old `pro`
 * tier is what is now sold as Premium, and the old `enterprise` tier is what is
 * now sold as Business. The new top tier starts out with no subscribers.
 */
export class ExpandWorkspacePlanTiers1786500000000 implements MigrationInterface {
  name = 'ExpandWorkspacePlanTiers1786500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of ['workspaces', 'subscriptions']) {
      const enumName = `${table}_plan_enum`;

      await queryRunner.query(`ALTER TABLE "${table}" ALTER COLUMN "plan" DROP DEFAULT`);
      await queryRunner.query(
        `ALTER TYPE "public"."${enumName}" RENAME TO "${enumName}_old"`
      );
      await queryRunner.query(
        `CREATE TYPE "public"."${enumName}" AS ENUM('free', 'premium', 'business', 'enterprise')`
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "plan" TYPE "public"."${enumName}" USING (
          CASE "plan"::text
            WHEN 'pro' THEN 'premium'
            WHEN 'enterprise' THEN 'business'
            ELSE "plan"::text
          END
        )::"public"."${enumName}"`
      );
      await queryRunner.query(`ALTER TABLE "${table}" ALTER COLUMN "plan" SET DEFAULT 'free'`);
      await queryRunner.query(`DROP TYPE "public"."${enumName}_old"`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of ['workspaces', 'subscriptions']) {
      const enumName = `${table}_plan_enum`;

      await queryRunner.query(`ALTER TABLE "${table}" ALTER COLUMN "plan" DROP DEFAULT`);
      await queryRunner.query(
        `ALTER TYPE "public"."${enumName}" RENAME TO "${enumName}_old"`
      );
      await queryRunner.query(
        `CREATE TYPE "public"."${enumName}" AS ENUM('free', 'pro', 'enterprise')`
      );
      // `business` and `enterprise` both fold back into the old `enterprise`
      // tier, which is the closest the three-tier ladder can express.
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "plan" TYPE "public"."${enumName}" USING (
          CASE "plan"::text
            WHEN 'premium' THEN 'pro'
            WHEN 'business' THEN 'enterprise'
            WHEN 'enterprise' THEN 'enterprise'
            ELSE "plan"::text
          END
        )::"public"."${enumName}"`
      );
      await queryRunner.query(`ALTER TABLE "${table}" ALTER COLUMN "plan" SET DEFAULT 'free'`);
      await queryRunner.query(`DROP TYPE "public"."${enumName}_old"`);
    }
  }
}
