
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { SellerApplication } from './entities/seller-application.entity.js';

import { CreateSellerApplicationDto } from './dto/create-seller-application.dto.js';

@Injectable()
export class SellersService {
  constructor(
    @InjectRepository(SellerApplication)
    private readonly sellerApplicationRepository: Repository<SellerApplication>,
  ) {}

  async createApplication(
    userId: string,
    dto: CreateSellerApplicationDto,
  ) {
    const existingApplication =
      await this.sellerApplicationRepository.findOne({
        where: {
          user: {
            id: userId,
          },
          status: 'PENDING',
        },
      });

    if (existingApplication) {
      throw new ConflictException(
        'Ya tienes una solicitud de vendedor pendiente.',
      );
    }

    const existingApprovedApplication =
      await this.sellerApplicationRepository.findOne({
        where: {
          user: {
            id: userId,
          },
          status: 'APPROVED',
        },
      });

    if (existingApprovedApplication) {
      throw new ConflictException(
        'Ya tienes una solicitud de vendedor aprobada.',
      );
    }

    const application = this.sellerApplicationRepository.create({
      user: {
        id: userId,
      },
      businessName: dto.businessName.trim(),
      description: dto.description?.trim() || null,
      taxId: dto.taxId?.trim() || null,
      phone: dto.phone?.trim() || null,
      status: 'PENDING',
    });

    const savedApplication =
      await this.sellerApplicationRepository.save(application);

    return {
      message: 'Solicitud de vendedor registrada correctamente.',
      application: {
        id: savedApplication.id,
        businessName: savedApplication.businessName,
        status: savedApplication.status,
        createdAt: savedApplication.createdAt,
      },
    };
  }

  async getMyApplication(userId: string) {
    const application =
      await this.sellerApplicationRepository.findOne({
        where: {
          user: {
            id: userId,
          },
        },
        order: {
          createdAt: 'DESC',
        },
      });

    if (!application) {
      throw new NotFoundException(
        'No tienes ninguna solicitud de vendedor registrada.',
      );
    }

    return {
      application: {
        id: application.id,
        businessName: application.businessName,
        description: application.description,
        taxId: application.taxId,
        phone: application.phone,
        status: application.status,
        rejectionReason: application.rejectionReason,
        reviewedAt: application.reviewedAt,
        createdAt: application.createdAt,
        updatedAt: application.updatedAt,
      },
    };
  }
}
