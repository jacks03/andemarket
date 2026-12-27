
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import type { Relation } from 'typeorm';
import { Product } from './product.entity.js';

@Entity('product_images')
@Index('idx_product_images_product_position', [
  'product',
  'position',
])
export class ProductImage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Product, (product) => product.images, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'product_id',
  })
  product: Relation<Product>;

  @Column({
    type: 'varchar',
    length: 2048,
  })
  url: string;

  @Column({
    name: 'storage_key',
    type: 'varchar',
    length: 512,
  })
  storageKey: string;

  @Column({
    name: 'alt_text',
    type: 'varchar',
    length: 150,
    nullable: true,
  })
  altText: string | null;

  @Column({
    type: 'int',
    default: 0,
  })
  position: number;

  @Column({
    name: 'is_primary',
    type: 'boolean',
    default: false,
  })
  isPrimary: boolean;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt: Date;
}
