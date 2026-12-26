import {
  Body,
  Controller,
  Post,
  Req,
  UseGuards,
  Get
} from '@nestjs/common';

import { SellersService } from './sellers.service.js';

import { CreateSellerApplicationDto } from './dto/create-seller-application.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

import type {
  AuthenticatedRequest,
} from '../auth/guards/jwt-auth.guard.js';

@Controller('sellers')
@UseGuards(JwtAuthGuard)
export class SellersController {
  constructor(
    private readonly sellersService: SellersService,
  ) {}

  @Post('applications')
  async createApplication(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateSellerApplicationDto,
  ) {
    return this.sellersService.createApplication(
      request.user.sub,
      dto,
    );
  }
  @Get('applications/me')
async getMyApplication(
  @Req() request: AuthenticatedRequest,
) {
  return this.sellersService.getMyApplication(
    request.user.sub,
  );
}
}