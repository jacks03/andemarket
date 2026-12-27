
import {
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';

@Injectable()
export class CloudinaryService implements OnModuleInit {
  private readonly logger = new Logger(CloudinaryService.name);

  constructor(
    private readonly configService: ConfigService,
  ) {}

  onModuleInit(): void {
    const cloudName = this.configService.get<string>(
      'CLOUDINARY_CLOUD_NAME',
    );

    const apiKey = this.configService.get<string>(
      'CLOUDINARY_API_KEY',
    );

    const apiSecret = this.configService.get<string>(
      'CLOUDINARY_API_SECRET',
    );

    if (!cloudName || !apiKey || !apiSecret) {
      throw new Error(
        'Faltan las credenciales de configuración de Cloudinary.',
      );
    }

    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });

    this.logger.log('Cloudinary configurado correctamente.');
  }

  async uploadImage(
    file: Buffer,
    folder: string,
  ): Promise<{
    url: string;
    publicId: string;
    format: string;
    bytes: number;
  }> {
    try {
      const result = await new Promise<any>((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            folder,
            resource_type: 'image',
          },
          (error, uploadResult) => {
            if (error) {
              reject(error);
              return;
            }

            resolve(uploadResult);
          },
        );

        uploadStream.end(file);
      });

      return {
        url: result.secure_url,
        publicId: result.public_id,
        format: result.format,
        bytes: result.bytes,
      };
    } catch (error) {
      this.logger.error('Error al subir imagen a Cloudinary.');

      throw new InternalServerErrorException(
        'No se pudo subir la imagen.',
      );
    }
  }

  async deleteImage(publicId: string): Promise<void> {
    try {
      const result = await cloudinary.uploader.destroy(publicId, {
        resource_type: 'image',
      });

      if (result.result !== 'ok' && result.result !== 'not found') {
        throw new Error('Cloudinary no pudo eliminar la imagen.');
      }
    } catch (error) {
      this.logger.error('Error al eliminar imagen de Cloudinary.');

      throw new InternalServerErrorException(
        'No se pudo eliminar la imagen.',
      );
    }
  }
}
