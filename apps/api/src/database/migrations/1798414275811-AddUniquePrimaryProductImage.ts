
import {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class AddUniquePrimaryProductImage1798414275811
  implements MigrationInterface
{
  name = 'AddUniquePrimaryProductImage1798414275811';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE UNIQUE INDEX
      "idx_product_images_one_primary_per_product"
      ON "product_images" ("product_id")
      WHERE "is_primary" = true
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX "idx_product_images_one_primary_per_product"
    `);
  }
}
