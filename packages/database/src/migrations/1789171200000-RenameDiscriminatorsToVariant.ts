import { MigrationInterface, QueryRunner } from 'typeorm';

export class RenameDiscriminatorsToVariant1789171200000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "on_call_schedules" RENAME COLUMN "kind" TO "variant"`);
    await queryRunner.query(
      `ALTER TYPE "public"."on_call_schedules_kind_enum" RENAME TO "on_call_schedules_variant_enum"`
    );
    await this.renameJsonKeys(queryRunner, 'kind', 'variant');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await this.renameJsonKeys(queryRunner, 'variant', 'kind');
    await queryRunner.query(
      `ALTER TYPE "public"."on_call_schedules_variant_enum" RENAME TO "on_call_schedules_kind_enum"`
    );
    await queryRunner.query(`ALTER TABLE "on_call_schedules" RENAME COLUMN "variant" TO "kind"`);
  }

  private async renameJsonKeys(
    queryRunner: QueryRunner,
    previous: string,
    next: string
  ): Promise<void> {
    await queryRunner.query(`
      UPDATE "escalation_policies"
      SET "tiers" = (
        SELECT COALESCE(jsonb_agg(
          CASE WHEN jsonb_typeof(tier->'targets') = 'array' THEN
            jsonb_set(tier, '{targets}', (
              SELECT COALESCE(jsonb_agg(
                CASE WHEN target ? '${previous}' THEN
                  (target - '${previous}') || jsonb_build_object('${next}', target->'${previous}')
                ELSE target END ORDER BY target_position
              ), '[]'::jsonb)
              FROM jsonb_array_elements(tier->'targets') WITH ORDINALITY AS targets(target, target_position)
            ))
          ELSE tier END ORDER BY tier_position
        ), '[]'::jsonb)
        FROM jsonb_array_elements("tiers") WITH ORDINALITY AS tiers(tier, tier_position)
      )
      WHERE jsonb_typeof("tiers") = 'array'
    `);
    await queryRunner.query(`
      UPDATE "incident_events"
      SET "metadata" = ("metadata" - '${previous}') ||
        jsonb_build_object('${next}', "metadata"->'${previous}')
      WHERE "metadata" ? '${previous}'
    `);
  }
}
