import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Product } from './entities/product.entity.js';
import { ProductsService } from './products.service.js';
import { ProductsController } from './products.controller.js';

import { SellerProfile } from '../sellers/entities/seller-profile.entity.js';
import { Category } from '../categories/entities/category.entity.js';

import { AuthModule } from '../auth/auth.module.js';

import { ProductImage } from './entities/product-image.entity.js';

import { CloudinaryModule } from '../../common/cloudinary/cloudinary.module.js';
import { ProductImagesService } from './product-images.service.js';
import { ProductImageValidatorService } from './product-image-validator.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
    Product, 
    ProductImage, 
    SellerProfile, 
    Category
  ]),
    AuthModule,
    CloudinaryModule,
  ],
  controllers: [ProductsController],
  providers: [
    ProductsService, 
    ProductImagesService, 
    ProductImageValidatorService,
],
  exports: [ProductsService],
})
export class ProductsModule {}
