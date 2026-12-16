import { MigrationInterface, QueryRunner } from "typeorm";

export class AddAnalyticsAndErrorEvents1797426696214 implements MigrationInterface {
  name = "AddAnalyticsAndErrorEvents1797426696214";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "analytics_event" (
        "id" BIGSERIAL PRIMARY KEY,
        "ts" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "visitorId" uuid NOT NULL,
        "userId" uuid REFERENCES "user"("id") ON DELETE SET NULL,
        "type" text NOT NULL,
        "patchId" uuid,
        "meta" jsonb,
        CONSTRAINT "analytics_event_type_check" CHECK ("type" IN (
          'session_start', 'page_view', 'editor_view', 'gate_hit',
          'patch_load', 'patch_save', 'patch_fork', 'patch_view', 'visitor_identified'
        ))
      )`
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_analytics_event_type_ts" ON "analytics_event" ("type", "ts")`
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_analytics_event_visitor_ts" ON "analytics_event" ("visitorId", "ts")`
    );
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "error_event" (
        "id" BIGSERIAL PRIMARY KEY,
        "ts" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "method" text NOT NULL,
        "route" text NOT NULL,
        "statusCode" integer NOT NULL,
        "message" text NOT NULL
      )`
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_error_event_ts" ON "error_event" ("ts")`
    );
    await queryRunner.query(`ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "lastActiveAt" TIMESTAMP`);
    await queryRunner.query(`ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "suspendedAt" TIMESTAMP`);
    await queryRunner.query(`ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "analytics_event"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "error_event"`);
    await queryRunner.query(`ALTER TABLE "user" DROP COLUMN IF EXISTS "lastActiveAt"`);
    await queryRunner.query(`ALTER TABLE "user" DROP COLUMN IF EXISTS "suspendedAt"`);
    await queryRunner.query(`ALTER TABLE "user" DROP COLUMN IF EXISTS "deletedAt"`);
  }
}