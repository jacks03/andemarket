import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
  Param,
  Patch,
  Delete,
} from '@nestjs/common';

import type { Request } from 'express';

import { ProductsService } from './products.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { GetProductsDto } from './dto/get-products.dto.js';
import { GetMyProductsDto } from './dto/get-my-products.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';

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
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findAll(@Query() dto: GetProductsDto) {
    return this.productsService.findAll(dto);
  }

  // Primero las rutas específicas.
  @Get('my')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SELLER')
  findMyProducts(
    @Query() dto: GetMyProductsDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.productsService.findMyProducts(
      dto,
      request.user.sub,
    );
  }

  // Después las rutas dinámicas.
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SELLER')
  create(
    @Body() dto: CreateProductDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.productsService.create(dto, request.user.sub);
  }

    @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SELLER')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.productsService.update(
      id,
      dto,
      request.user.sub,
    );
  }

  @Delete(':id')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SELLER')
archive(
  @Param('id') id: string,
  @Req() request: AuthenticatedRequest,
) {
  return this.productsService.archive(
    id,
    request.user.sub,
  );
}
}
