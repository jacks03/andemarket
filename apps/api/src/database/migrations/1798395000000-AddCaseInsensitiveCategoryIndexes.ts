
import {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class AddCaseInsensitiveCategoryIndexes1798395000000
  implements MigrationInterface
{
  name = 'AddCaseInsensitiveCategoryIndexes1798395000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_categories_name_normalized_unique"
      ON "categories" (LOWER(BTRIM("name")))
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_categories_slug_normalized_unique"
      ON "categories" (LOWER("slug"))
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX "idx_categories_slug_normalized_unique"
    `);

    await queryRunner.query(`
      DROP INDEX "idx_categories_name_normalized_unique"
    `);
  }
}
