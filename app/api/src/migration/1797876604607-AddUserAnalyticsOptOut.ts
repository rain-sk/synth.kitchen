import { MigrationInterface, QueryRunner } from "typeorm";

export class AddUserAnalyticsOptOut1797876604607 implements MigrationInterface {
  name = "AddUserAnalyticsOptOut1797876604607";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "analyticsOptOut" boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user" DROP COLUMN IF EXISTS "analyticsOptOut"`,
    );
  }
}