import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { SellersService } from './sellers.service.js';

import { CreateSellerApplicationDto } from './dto/create-seller-application.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

import { RolesGuard } from '../roles/guards/roles.guard.js';
import { Roles } from '../roles/decorators/roles.decorator.js';

import type { AuthenticatedRequest } from '../auth/guards/jwt-auth.guard.js';

import { RejectSellerApplicationDto } from './dto/reject-seller-application.dto.js';

import { GetSellerApplicationsDto } from './dto/get-seller-applications.dto.js';

@Controller('sellers')
@UseGuards(JwtAuthGuard)
export class SellersController {
  constructor(private readonly sellersService: SellersService) {}

  @Post('applications')
  async createApplication(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateSellerApplicationDto,
  ) {
    return this.sellersService.createApplication(request.user.sub, dto);
  }
  @Get('applications/me')
  async getMyApplication(@Req() request: AuthenticatedRequest) {
    return this.sellersService.getMyApplication(request.user.sub);
  }
  @Patch('applications/:id/approve')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  async approveApplication(
    @Param('id') applicationId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.sellersService.approveApplication(
      applicationId,
      request.user.sub,
    );
  }
  @Get('applications')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  async getApplications(@Query() dto: GetSellerApplicationsDto) {
    return this.sellersService.getApplications(dto);
  }

  @Patch('applications/:id/reject')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  async rejectApplication(
    @Param('id') applicationId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: RejectSellerApplicationDto,
  ) {
    return this.sellersService.rejectApplication(
      applicationId,
      request.user.sub,
      dto,
    );
  }
}
