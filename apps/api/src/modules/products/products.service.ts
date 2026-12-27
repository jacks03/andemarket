
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Product } from './entities/product.entity.js';
import { ProductStatus } from './enums/product-status.enum.js';
import { CreateProductDto } from './dto/create-product.dto.js';

import { SellerProfile } from '../sellers/entities/seller-profile.entity.js';
import { Category } from '../categories/entities/category.entity.js';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,

    @InjectRepository(SellerProfile)
    private readonly sellerRepository: Repository<SellerProfile>,

    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
  ) {}

  async create(dto: CreateProductDto, userId: string) {
    // 1. Buscar el perfil del vendedor autenticado.
    const seller = await this.sellerRepository.findOne({
      where: {
        user: {
          id: userId,
        },
      },
    });

    if (!seller) {
      throw new ForbiddenException(
        'No tienes un perfil de vendedor aprobado.',
      );
    }

    // 2. Verificar que la categoría exista y esté activa.
    const category = await this.categoryRepository.findOne({
      where: {
        id: dto.categoryId,
        isActive: true,
      },
    });

    if (!category) {
      throw new NotFoundException(
        'La categoría no existe o está inactiva.',
      );
    }

    // 3. Normalizar los datos.
    const name = dto.name.trim();
    const slug = dto.slug.trim().toLowerCase();

    // 4. Comprobar que el slug no esté registrado.
    const existingProduct = await this.productRepository.findOne({
      where: {
        slug,
      },
    });

    if (existingProduct) {
      throw new ConflictException(
        'Ya existe un producto con ese slug.',
      );
    }

    // 5. Preparar el producto.
    const product = this.productRepository.create({
      name,
      slug,
      description: dto.description?.trim() || null,
      price: dto.price,
      currency: 'PEN',
      status: ProductStatus.DRAFT,
      seller,
      category,
    });

    try {
      const savedProduct = await this.productRepository.save(product);

      return {
        id: savedProduct.id,
        name: savedProduct.name,
        slug: savedProduct.slug,
        description: savedProduct.description,
        price: savedProduct.price,
        currency: savedProduct.currency,
        status: savedProduct.status,
        sellerId: seller.id,
        categoryId: category.id,
        publishedAt: savedProduct.publishedAt,
        createdAt: savedProduct.createdAt,
      };
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new ConflictException(
          'Ya existe un producto con ese slug.',
        );
      }

      throw error;
    }
  }
}
