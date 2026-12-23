
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { User } from './entities/user.entity.js';
import { UserRole } from './entities/user-role.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, UserRole]),
  ],
  exports: [TypeOrmModule],
})
export class UsersModule {}
