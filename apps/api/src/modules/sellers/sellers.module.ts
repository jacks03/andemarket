
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { SellerProfile } from './entities/seller-profile.entity.js';
import { SellerApplication } from './entities/seller-application.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SellerProfile,
      SellerApplication,
    ]),
  ],
  exports: [TypeOrmModule],
})
export class SellersModule {}
