import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Product } from './entities/product.entity.js';
import { ProductsService } from './products.service.js';
import { ProductsController } from './products.controller.js';

import { SellerProfile } from '../sellers/entities/seller-profile.entity.js';
import { Category } from '../categories/entities/category.entity.js';

import { AuthModule } from '../auth/auth.module.js';

import { ProductImage } from './entities/product-image.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Product, ProductImage, SellerProfile, Category]),
    AuthModule,
  ],
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
