import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Role } from './entities/role.entity.js';
import { RolesGuard } from './guards/roles.guard.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Role]),
  ],
  providers: [RolesGuard],
  exports: [
    TypeOrmModule,
    RolesGuard,
  ],
})
export class RolesModule {}