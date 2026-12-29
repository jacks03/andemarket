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
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';

import type { Request } from 'express';

import { ProductsService } from './products.service.js';
import { ProductImagesService } from './product-images.service.js';

import { CreateProductDto } from './dto/create-product.dto.js';
import { GetProductsDto } from './dto/get-products.dto.js';
import { GetMyProductsDto } from './dto/get-my-products.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../roles/guards/roles.guard.js';
import { Roles } from '../roles/decorators/roles.decorator.js';

interface UploadedImageFile {
  buffer: Buffer;
  mimetype: string;
  size: number;
  originalname: string;
}

type AuthenticatedRequest = Request & {
  user: {
    sub: string;
    email: string;
    roles: string[];
  };
};

@Controller('products')
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly productImagesService: ProductImagesService,
  ) {}

  @Get()
  findAll(@Query() dto: GetProductsDto) {
    return this.productsService.findAll(dto);
  }

  @Get('my')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SELLER')
  findMyProducts(
    @Query() dto: GetMyProductsDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.productsService.findMyProducts(dto, request.user.sub);
  }

  @Post(':id/images')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SELLER')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
      },
    }),
  )
  uploadImage(
    @Param('id') id: string,
    @UploadedFile() file: UploadedImageFile,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.productImagesService.uploadImage(id, request.user.sub, file);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Get(':id/images')
  findProductImages(@Param('id') id: string) {
    return this.productImagesService.findProductImages(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SELLER')
  create(@Body() dto: CreateProductDto, @Req() request: AuthenticatedRequest) {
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
    return this.productsService.update(id, dto, request.user.sub);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SELLER')
  archive(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.productsService.archive(id, request.user.sub);
  }

  @Patch(':id/publish')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SELLER')
  publish(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.productsService.publish(id, request.user.sub);
  }
}
