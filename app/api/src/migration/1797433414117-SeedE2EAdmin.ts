import { MigrationInterface, QueryRunner } from "typeorm";

const adminEmail = (i: number) => ["skci-admin", `${i}@synth.kitchen`].join("-");
const adminCount = () => Math.max(1, Number(process.env.E2E_ADMIN_COUNT) || 3);

export class SeedE2EAdmin1797433414117 implements MigrationInterface {
  name = "SeedE2EAdmin1797433414117";

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (process.env.E2E_SEED_ADMIN !== "1") return;
    for (let i = 1; i <= adminCount(); i++) {
      await queryRunner.query(
        `INSERT INTO "user" ("email", "username", "admin", "verified")
         VALUES ($1, $2, true, true)
         ON CONFLICT ("email") DO UPDATE SET admin = true, verified = true`,
        [adminEmail(i), `skci-admin-${i}`]
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "user" WHERE "email" LIKE 'skci-admin-%@synth.kitchen'`);
  }
}