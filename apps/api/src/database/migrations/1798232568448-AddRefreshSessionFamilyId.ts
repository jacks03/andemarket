import { MigrationInterface, QueryRunner } from "typeorm";

export class AddRefreshSessionFamilyId1798232568448 implements MigrationInterface {
    name = 'AddRefreshSessionFamilyId1798232568448'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "refresh_sessions" ADD "family_id" uuid NOT NULL`);
        await queryRunner.query(`CREATE INDEX "idx_refresh_sessions_family_id" ON "refresh_sessions"  ("family_id") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."idx_refresh_sessions_family_id"`);
        await queryRunner.query(`ALTER TABLE "refresh_sessions" DROP COLUMN "family_id"`);
    }

}
