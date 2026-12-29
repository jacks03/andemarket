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
import { UpdateProductDto } from './dto/update-product.dto.js';

import { SellerProfile } from '../sellers/entities/seller-profile.entity.js';
import { Category } from '../categories/entities/category.entity.js';

import { GetProductsDto } from './dto/get-products.dto.js';
import { GetMyProductsDto } from './dto/get-my-products.dto.js';

import { ProductImage } from './entities/product-image.entity.js';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,

    @InjectRepository(SellerProfile)
    private readonly sellerRepository: Repository<SellerProfile>,

    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,

    @InjectRepository(ProductImage)
    private readonly productImageRepository: Repository<ProductImage>,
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
      throw new ForbiddenException('No tienes un perfil de vendedor aprobado.');
    }

    // 2. Verificar que la categoría exista y esté activa.
    const category = await this.categoryRepository.findOne({
      where: {
        id: dto.categoryId,
        isActive: true,
      },
    });

    if (!category) {
      throw new NotFoundException('La categoría no existe o está inactiva.');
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
      throw new ConflictException('Ya existe un producto con ese slug.');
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
        throw new ConflictException('Ya existe un producto con ese slug.');
      }

      throw error;
    }
  }
  async update(id: string, dto: UpdateProductDto, userId: string) {
    // 1. Buscar el producto y comprobar que pertenece al vendedor autenticado.
    // 1. Buscar el perfil del vendedor autenticado.
    const seller = await this.sellerRepository.findOne({
      where: {
        user: {
          id: userId,
        },
      },
    });

    if (!seller) {
      throw new ForbiddenException('No tienes un perfil de vendedor aprobado.');
    }

    // 2. Buscar el producto y comprobar su propiedad.
    const product = await this.productRepository.findOne({
      where: {
        id,
        seller: {
          id: seller.id,
        },
      },
      relations: {
        seller: true,
        category: true,
      },
    });

    if (!product) {
      throw new NotFoundException(
        'El producto no existe o no tienes permiso para modificarlo.',
      );
    }

    if (!product) {
      throw new NotFoundException(
        'El producto no existe o no tienes permiso para modificarlo.',
      );
    }
    if (product.status === ProductStatus.ARCHIVED) {
      throw new ConflictException(
        'No se puede modificar un producto archivado.',
      );
    }

    // 2. Si se envía una categoría, comprobar que exista y esté activa.
    if (dto.categoryId !== undefined) {
      const category = await this.categoryRepository.findOne({
        where: {
          id: dto.categoryId,
          isActive: true,
        },
      });

      if (!category) {
        throw new NotFoundException('La categoría no existe o está inactiva.');
      }

      product.category = category;
    }

    // 3. Si se envía un slug, comprobar que no pertenezca a otro producto.
    if (dto.slug !== undefined) {
      const slug = dto.slug.trim().toLowerCase();

      const existingProduct = await this.productRepository.findOne({
        where: {
          slug,
        },
      });

      if (existingProduct && existingProduct.id !== product.id) {
        throw new ConflictException('Ya existe otro producto con ese slug.');
      }

      product.slug = slug;
    }

    // 4. Actualizar únicamente los campos enviados.
    if (dto.name !== undefined) {
      product.name = dto.name.trim();
    }

    if (dto.description !== undefined) {
      product.description = dto.description.trim() || null;
    }

    if (dto.price !== undefined) {
      product.price = dto.price;
    }

    // 5. Guardar los cambios.
    try {
      const updatedProduct = await this.productRepository.save(product);

      return {
        id: updatedProduct.id,
        name: updatedProduct.name,
        slug: updatedProduct.slug,
        description: updatedProduct.description,
        price: updatedProduct.price,
        currency: updatedProduct.currency,
        status: updatedProduct.status,
        sellerId: product.seller.id,
        categoryId: product.category.id,
        publishedAt: updatedProduct.publishedAt,
        createdAt: updatedProduct.createdAt,
        updatedAt: updatedProduct.updatedAt,
      };
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new ConflictException('Ya existe otro producto con ese slug.');
      }

      throw error;
    }
  }
  async archive(id: string, userId: string) {
    // 1. Buscar el perfil del vendedor usando el ID del usuario.
    const seller = await this.sellerRepository.findOne({
      where: {
        user: {
          id: userId,
        },
      },
    });

    // 2. Verificar que el usuario tenga un perfil de vendedor.
    if (!seller) {
      throw new ForbiddenException('No tienes un perfil de vendedor aprobado.');
    }

    // 3. Buscar el producto y comprobar que pertenece al vendedor.
    const product = await this.productRepository.findOne({
      where: {
        id: id,
        seller: {
          id: seller.id,
        },
      },
    });

    // 4. Verificar que el producto exista y pertenezca al vendedor.
    if (!product) {
      throw new NotFoundException(
        'El producto no existe o no tienes permiso para archivarlo.',
      );
    }

    // 5. Comprobar que el producto todavía no esté archivado.
    if (product.status === ProductStatus.ARCHIVED) {
      throw new ConflictException('El producto ya se encuentra archivado.');
    }

    // 6. Cambiar el estado del producto.
    product.status = ProductStatus.ARCHIVED;

    // 7. Guardar los cambios en PostgreSQL.
    const archivedProduct = await this.productRepository.save(product);

    // 8. Devolver la información del producto archivado.
    return {
      id: archivedProduct.id,
      name: archivedProduct.name,
      status: archivedProduct.status,
      updatedAt: archivedProduct.updatedAt,
      message: 'Producto archivado correctamente.',
    };
  }


  async publish(id: string, userId: string) {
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

    // 2. Buscar el producto y verificar su propietario.
    const product = await this.productRepository.findOne({
      where: {
        id,
        seller: {
          id: seller.id,
        },
      },
      relations: {
        category: true,
      },
    });

    if (!product) {
      throw new NotFoundException(
        'El producto no existe o no tienes permiso para publicarlo.',
      );
    }

    // 3. Verificar el estado actual.
    if (product.status === ProductStatus.ACTIVE) {
      throw new ConflictException('El producto ya está publicado.');
    }

    if (product.status !== ProductStatus.DRAFT) {
      throw new ConflictException(
        'Solo se pueden publicar productos en estado DRAFT.',
      );
    }

    // 4. Verificar que la categoría esté activa.
    if (!product.category.isActive) {
      throw new ConflictException(
        'No puedes publicar un producto de una categoría inactiva.',
      );
    }

    // 5. Verificar que el producto tenga imágenes.
    const imageCount = await this.productImageRepository.count({
      where: {
        product: {
          id: product.id,
        },
      },
    });

    if (imageCount === 0) {
      throw new ConflictException(
        'Debes agregar al menos una imagen antes de publicar el producto.',
      );
    }

    // 6. Verificar que exista una imagen principal.
    const primaryImage = await this.productImageRepository.findOne({
      where: {
        product: {
          id: product.id,
        },
        isPrimary: true,
      },
    });

    if (!primaryImage) {
      throw new ConflictException(
        'El producto debe tener una imagen principal.',
      );
    }

    // 7. Publicar el producto.
    product.status = ProductStatus.ACTIVE;
    product.publishedAt = new Date();

    const publishedProduct = await this.productRepository.save(product);

    // 8. Devolver la información pública.
    return {
      id: publishedProduct.id,
      name: publishedProduct.name,
      slug: publishedProduct.slug,
      status: publishedProduct.status,
      publishedAt: publishedProduct.publishedAt,
      message: 'Producto publicado correctamente.',
    };
  }


  async findAll(dto: GetProductsDto) {
    const page = dto.page;
    const limit = dto.limit;
    const skip = (page - 1) * limit;

    const queryBuilder = this.productRepository
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.category', 'category')
      .leftJoinAndSelect('product.seller', 'seller')
      .where('product.status = :status', {
        status: ProductStatus.ACTIVE,
      })
      .andWhere('category.isActive = :isActive', {
        isActive: true,
      });

    if (dto.categoryId) {
      queryBuilder.andWhere('category.id = :categoryId', {
        categoryId: dto.categoryId,
      });
    }

    queryBuilder
      .orderBy('product.publishedAt', 'DESC', 'NULLS LAST')
      .addOrderBy('product.createdAt', 'DESC')
      .skip(skip)
      .take(limit);

    const [products, total] = await queryBuilder.getManyAndCount();

    return {
      data: products.map((product) => ({
        id: product.id,
        name: product.name,
        slug: product.slug,
        description: product.description,
        price: product.price,
        currency: product.currency,
        status: product.status,
        category: {
          id: product.category.id,
          name: product.category.name,
          slug: product.category.slug,
        },
        seller: {
          id: product.seller.id,
          businessName: product.seller.businessName,
        },
        publishedAt: product.publishedAt,
        createdAt: product.createdAt,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
  async findOne(id: string) {
    const product = await this.productRepository
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.category', 'category')
      .leftJoinAndSelect('product.seller', 'seller')
      .where('product.id = :id', { id })
      .andWhere('product.status = :status', {
        status: ProductStatus.ACTIVE,
      })
      .andWhere('category.isActive = :isActive', {
        isActive: true,
      })
      .getOne();

    if (!product) {
      throw new NotFoundException(
        'El producto no existe o no está disponible.',
      );
    }

    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      price: product.price,
      currency: product.currency,
      category: {
        id: product.category.id,
        name: product.category.name,
        slug: product.category.slug,
      },
      seller: {
        id: product.seller.id,
        businessName: product.seller.businessName,
      },
      publishedAt: product.publishedAt,
      createdAt: product.createdAt,
    };
  }
  async findMyProducts(dto: GetMyProductsDto, userId: string) {
    const page = dto.page;
    const limit = dto.limit;
    const skip = (page - 1) * limit;

    const seller = await this.sellerRepository.findOne({
      where: {
        user: {
          id: userId,
        },
      },
    });

    if (!seller) {
      throw new ForbiddenException('No tienes un perfil de vendedor aprobado.');
    }

    const queryBuilder = this.productRepository
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.category', 'category')
      .where('product.seller_id = :sellerId', {
        sellerId: seller.id,
      });

    if (dto.status) {
      queryBuilder.andWhere('product.status = :status', {
        status: dto.status,
      });
    }

    queryBuilder.orderBy('product.createdAt', 'DESC').skip(skip).take(limit);

    const [products, total] = await queryBuilder.getManyAndCount();

    return {
      data: products.map((product) => ({
        id: product.id,
        name: product.name,
        slug: product.slug,
        description: product.description,
        price: product.price,
        currency: product.currency,
        status: product.status,
        category: {
          id: product.category.id,
          name: product.category.name,
          slug: product.category.slug,
        },
        publishedAt: product.publishedAt,
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
