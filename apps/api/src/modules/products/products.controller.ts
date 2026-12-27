
import {
  Body,
  Controller,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import type { Request } from 'express';

import { ProductsService } from './products.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../roles/guards/roles.guard.js';
import { Roles } from '../roles/decorators/roles.decorator.js';

type AuthenticatedRequest = Request & {
  user: {
    sub: string;
    email: string;
    roles: string[];
  };
};

@Controller('products')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SELLER')
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
  ) {}

  @Post()
  create(
    @Body() dto: CreateProductDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.productsService.create(
      dto,
      request.user.sub,
    );
  }
}
