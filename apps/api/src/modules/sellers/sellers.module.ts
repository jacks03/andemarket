
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from '../auth/auth.module.js';
import { RolesModule } from '../roles/roles.module.js';

import { SellerProfile } from './entities/seller-profile.entity.js';
import { SellerApplication } from './entities/seller-application.entity.js';

import { SellersService } from './sellers.service.js';
import { SellersController } from './sellers.controller.js';

@Module({
  imports: [
    AuthModule,
    RolesModule,

    TypeOrmModule.forFeature([
      SellerProfile,
      SellerApplication,
    ]),
  ],
  controllers: [
    SellersController,
  ],
  providers: [
    SellersService,
  ],
  exports: [
    SellersService,
    TypeOrmModule,
  ],
})
export class SellersModule {}