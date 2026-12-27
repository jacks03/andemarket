
import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';

import { fileTypeFromBuffer } from 'file-type';

interface UploadedImageFile {
  buffer: Buffer;
  mimetype: string;
  size: number;
  originalname: string;
}

@Injectable()
export class ProductImageValidatorService {
  private readonly MAX_FILE_SIZE = 5 * 1024 * 1024;

  private readonly ALLOWED_MIME_TYPES = [
    'image/jpeg',
    'image/png',
    'image/webp',
  ];

  async validate(file: UploadedImageFile): Promise<void> {
    if (!file) {
      throw new BadRequestException(
        'Debes seleccionar una imagen.',
      );
    }

    if (file.size > this.MAX_FILE_SIZE) {
      throw new BadRequestException(
        'La imagen no puede superar los 5 MB.',
      );
    }

    if (!this.ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        'Formato no permitido. Utiliza JPEG, PNG o WEBP.',
      );
    }

    const detectedType = await fileTypeFromBuffer(file.buffer);

    if (
      !detectedType ||
      !this.ALLOWED_MIME_TYPES.includes(detectedType.mime)
    ) {
      throw new BadRequestException(
        'El contenido del archivo no corresponde a una imagen JPEG, PNG o WEBP válida.',
      );
    }

    if (detectedType.mime !== file.mimetype) {
      throw new BadRequestException(
        'El tipo de archivo no coincide con su contenido real.',
      );
    }
  }
}
