import { MigrationInterface, QueryRunner } from "typeorm";

const E2E_ADMIN_EMAIL = ["skci-admin", "synth.kitchen"].join("@");

export class SeedE2EAdmin1797433414117 implements MigrationInterface {
  name = "SeedE2EAdmin1797433414117";

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (process.env.E2E_SEED_ADMIN !== "1") return;
    await queryRunner.query(
      `INSERT INTO "user" ("email", "username", "admin", "verified")
       VALUES ($1, $2, true, true)
       ON CONFLICT ("email") DO UPDATE SET admin = true, verified = true`,
      [E2E_ADMIN_EMAIL, "skci-admin"]
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "user" WHERE "email" = $1`, [
      E2E_ADMIN_EMAIL,
    ]);
  }
}