import { MigrationInterface, QueryRunner } from 'typeorm';

export class RenameIntegrationDeliveryKind1797000000000 implements MigrationInterface {
  name = 'RenameIntegrationDeliveryKind1797000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "integration_deliveries" RENAME COLUMN "kind" TO "variant"`
    );
    await queryRunner.query(
      `ALTER TYPE "public"."integration_deliveries_kind_enum" RENAME TO "integration_deliveries_variant_enum"`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."integration_deliveries_variant_enum" RENAME TO "integration_deliveries_kind_enum"`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_deliveries" RENAME COLUMN "variant" TO "kind"`
    );
  }
}
