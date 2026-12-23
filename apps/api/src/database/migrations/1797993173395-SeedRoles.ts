
import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedRoles1797993173395 implements MigrationInterface {
  name = 'SeedRoles1797993173395';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "roles" ("name", "description")
      VALUES
        ('BUYER', 'Usuario que compra productos en AndeMarket'),
        ('SELLER', 'Usuario autorizado para vender productos'),
        ('ADMIN', 'Administrador de la plataforma')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM "roles"
      WHERE "name" IN ('BUYER', 'SELLER', 'ADMIN')
    `);
  }
}
