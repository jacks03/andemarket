import {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class AddUniquePendingSellerApplicationPerUser1798320000000
  implements MigrationInterface
{
  name = 'AddUniquePendingSellerApplicationPerUser1798320000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_seller_applications_one_pending_per_user"
      ON "seller_applications" ("user_id")
      WHERE "status" = 'PENDING'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX "idx_seller_applications_one_pending_per_user"
    `);
  }
}