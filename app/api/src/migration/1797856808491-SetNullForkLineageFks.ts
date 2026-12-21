import { MigrationInterface, QueryRunner } from "typeorm";

export class SetNullForkLineageFks1797856808491
  implements MigrationInterface
{
  name = "SetNullForkLineageFks1797856808491";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "saved_patch_state" DROP CONSTRAINT "FK_965ec74b0c965eb9179d58194a5"`,
    );
    await queryRunner.query(
      `ALTER TABLE "saved_patch_state" ADD CONSTRAINT "FK_965ec74b0c965eb9179d58194a5" FOREIGN KEY ("ancestorId") REFERENCES "saved_patch_state"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "patch" DROP CONSTRAINT "FK_efcf1841028111e004b41b325d6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "patch" ADD CONSTRAINT "FK_efcf1841028111e004b41b325d6" FOREIGN KEY ("forkedFromId") REFERENCES "patch"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "patch" DROP CONSTRAINT "FK_efcf1841028111e004b41b325d6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "patch" ADD CONSTRAINT "FK_efcf1841028111e004b41b325d6" FOREIGN KEY ("forkedFromId") REFERENCES "patch"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "saved_patch_state" DROP CONSTRAINT "FK_965ec74b0c965eb9179d58194a5"`,
    );
    await queryRunner.query(
      `ALTER TABLE "saved_patch_state" ADD CONSTRAINT "FK_965ec74b0c965eb9179d58194a5" FOREIGN KEY ("ancestorId") REFERENCES "saved_patch_state"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }
}