import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import type { Relation } from 'typeorm';

import { Category } from '../../categories/entities/category.entity.js';
import { SellerProfile } from '../../sellers/entities/seller-profile.entity.js';
import { ProductStatus } from '../enums/product-status.enum.js';
import { ProductImage } from './product-image.entity.js';

@Entity('products')
@Index('idx_products_seller_status', ['seller', 'status'])
@Index('idx_products_category_status', ['category', 'status'])
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    type: 'varchar',
    length: 150,
  })
  name: string;

  @Column({
    type: 'varchar',
    length: 180,
    unique: true,
  })
  slug: string;

  @Column({
    type: 'text',
    nullable: true,
  })
  description: string | null;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
  })
  price: string;

  @Column({
    type: 'varchar',
    length: 3,
    default: 'PEN',
  })
  currency: string;

  @Column({
    type: 'enum',
    enum: ProductStatus,
    enumName: 'products_status_enum',
    default: ProductStatus.DRAFT,
  })
  status: ProductStatus;

  @ManyToOne(() => SellerProfile, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'seller_id',
  })
  seller: SellerProfile;

  @ManyToOne(() => Category, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'category_id',
  })
  category: Category;

    @Column({
    name: 'published_at',
    type: 'timestamptz',
    nullable: true,
  })
  publishedAt: Date | null;

  @OneToMany(() => ProductImage, (productImage) => productImage.product)
  images: Relation<ProductImage[]>;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamptz',
  })
  updatedAt: Date;
}
