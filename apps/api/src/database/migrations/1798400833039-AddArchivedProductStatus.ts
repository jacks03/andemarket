import {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class AddArchivedProductStatus1798400833039
  implements MigrationInterface
{
  name = 'AddArchivedProductStatus1798400833039';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TYPE "public"."products_status_enum"
      ADD VALUE IF NOT EXISTS 'ARCHIVED'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // PostgreSQL no permite eliminar directamente un valor de ENUM.
    // Se conserva ARCHIVED al revertir esta migración.
  }
}