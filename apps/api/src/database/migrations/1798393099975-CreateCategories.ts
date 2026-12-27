
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCategories1798393099975
  implements MigrationInterface
{
  name = 'CreateCategories1798393099975';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" character varying(100) NOT NULL,
        "slug" character varying(120) NOT NULL,
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "parent_id" uuid,
        CONSTRAINT "UQ_8b0be371d28245da6e4f4b61878"
          UNIQUE ("name"),
        CONSTRAINT "UQ_420d9f679d41281f282f5bc7d09"
          UNIQUE ("slug"),
        CONSTRAINT "PK_24dbc6126a28ff948da33e97d3b"
          PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "categories"
      ADD CONSTRAINT "FK_88cea2dc9c31951d06437879b40"
      FOREIGN KEY ("parent_id")
      REFERENCES "categories"("id")
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "categories"
      DROP CONSTRAINT "FK_88cea2dc9c31951d06437879b40"
    `);

    await queryRunner.query(`
      DROP TABLE "categories"
    `);
  }
}
