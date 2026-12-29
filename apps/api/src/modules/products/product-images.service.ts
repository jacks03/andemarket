
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Product } from './entities/product.entity.js';
import { ProductImage } from './entities/product-image.entity.js';
import { ProductStatus } from './enums/product-status.enum.js';
import { SellerProfile } from '../sellers/entities/seller-profile.entity.js';

import { CloudinaryService } from '../../common/cloudinary/cloudinary.service.js';
import { ProductImageValidatorService } from './product-image-validator.service.js';

interface UploadedImageFile {
  buffer: Buffer;
  mimetype: string;
  size: number;
  originalname: string;
}

@Injectable()
export class ProductImagesService {
  private readonly MAX_IMAGES_PER_PRODUCT = 5;

  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,

    @InjectRepository(ProductImage)
    private readonly productImageRepository: Repository<ProductImage>,

    @InjectRepository(SellerProfile)
    private readonly sellerRepository: Repository<SellerProfile>,

    private readonly cloudinaryService: CloudinaryService,

    private readonly imageValidator: ProductImageValidatorService,
  ) {}

  async uploadImage(
    productId: string,
    userId: string,
    file: UploadedImageFile,
  ) {
    // 1. Validar el archivo antes de procesarlo.
    await this.imageValidator.validate(file);

    // 2. Buscar el perfil del vendedor autenticado.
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

    let uploadedPublicId: string | null = null;

    try {
      // 3. Ejecutar la operación dentro de una transacción.
      const savedImage = await this.productRepository.manager.transaction(
        async (manager) => {
          const productRepository = manager.getRepository(Product);
          const imageRepository = manager.getRepository(ProductImage);

          // 4. Bloquear el producto para coordinar cargas simultáneas.
          const product = await productRepository.findOne({
            where: {
              id: productId,
              seller: {
                id: seller.id,
              },
            },
            lock: {
              mode: 'pessimistic_write',
            },
          });

          if (!product) {
            throw new NotFoundException(
              'El producto no existe o no tienes permiso para modificar sus imágenes.',
            );
          }

          if (product.status === ProductStatus.ARCHIVED) {
            throw new ConflictException(
              'No puedes agregar imágenes a un producto archivado.',
            );
          }

          // 5. Contar las imágenes mientras el producto está bloqueado.
          const currentImages = await imageRepository.count({
            where: {
              product: {
                id: productId,
              },
            },
          });

          if (currentImages >= this.MAX_IMAGES_PER_PRODUCT) {
            throw new ConflictException(
              'El producto ya alcanzó el límite de 5 imágenes.',
            );
          }

          // 6. Subir la imagen a Cloudinary.
          const uploadedImage = await this.cloudinaryService.uploadImage(
            file.buffer,
            `andemarket/products/${productId}`,
          );

          uploadedPublicId = uploadedImage.publicId;

          // 7. Guardar los metadatos en PostgreSQL.
          const image = imageRepository.create({
            product,
            url: uploadedImage.url,
            storageKey: uploadedImage.publicId,
            altText: null,
            position: currentImages,
            isPrimary: currentImages === 0,
          });

          return imageRepository.save(image);
        },
      );

      return {
        id: savedImage.id,
        productId,
        url: savedImage.url,
        storageKey: savedImage.storageKey,
        altText: savedImage.altText,
        position: savedImage.position,
        isPrimary: savedImage.isPrimary,
        createdAt: savedImage.createdAt,
      };
    } catch (error) {
      // 8. Si falla la transacción, intentar limpiar Cloudinary.
      if (uploadedPublicId) {
        try {
          await this.cloudinaryService.deleteImage(uploadedPublicId);
        } catch {
          // Conservamos el error original.
        }
      }

      throw error;
    }
  }


  async findProductImages(productId: string) {
    // 1. Verificar que el producto exista y no esté archivado.
    const product = await this.productRepository.findOne({
      where: {
        id: productId,
        status: ProductStatus.ACTIVE,
      },
      select: {
        id: true,
      },
    });

    if (!product) {
      throw new NotFoundException('Producto no encontrado.');
    }

    // 2. Obtener las imágenes ordenadas por posición.
    const images = await this.productImageRepository.find({
      where: {
        product: {
          id: productId,
        },
      },
      order: {
        position: 'ASC',
        createdAt: 'ASC',
      },
    });

    // 3. Devolver los datos públicos de las imágenes.
    return images.map((image) => ({
      id: image.id,
      productId,
      url: image.url,
      altText: image.altText,
      position: image.position,
      isPrimary: image.isPrimary,
      createdAt: image.createdAt,
    }));
  }

}
