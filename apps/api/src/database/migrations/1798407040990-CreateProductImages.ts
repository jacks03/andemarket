
import {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class CreateProductImages1798407040990
  implements MigrationInterface
{
  name = 'CreateProductImages1798407040990';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "product_images" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "url" character varying(2048) NOT NULL,
        "storage_key" character varying(512) NOT NULL,
        "alt_text" character varying(150),
        "position" integer NOT NULL DEFAULT 0,
        "is_primary" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "product_id" uuid NOT NULL,
        CONSTRAINT "PK_1974264ea7265989af8392f63a1"
          PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_product_images_product_position"
      ON "product_images" ("product_id", "position")
    `);

    await queryRunner.query(`
      ALTER TABLE "product_images"
      ADD CONSTRAINT "FK_4f166bb8c2bfcef2498d97b4068"
      FOREIGN KEY ("product_id")
      REFERENCES "products"("id")
      ON DELETE CASCADE
      ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "product_images"
      DROP CONSTRAINT "FK_4f166bb8c2bfcef2498d97b4068"
    `);

    await queryRunner.query(`
      DROP INDEX "idx_product_images_product_position"
    `);

    await queryRunner.query(`
      DROP TABLE "product_images"
    `);
  }
}
