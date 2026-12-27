import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, FindOptionsWhere } from 'typeorm';

import { SellerApplication } from './entities/seller-application.entity.js';

import { SellerProfile } from './entities/seller-profile.entity.js';
import { Role } from '../roles/entities/role.entity.js';
import { UserRole } from '../users/entities/user-role.entity.js';

import { CreateSellerApplicationDto } from './dto/create-seller-application.dto.js';

import { User } from '../users/entities/user.entity.js';

import { RejectSellerApplicationDto } from './dto/reject-seller-application.dto.js';

import {
  GetSellerApplicationsDto,
} from './dto/get-seller-applications.dto.js';

import {
  SellerApplicationStatus,
} from './dto/get-seller-applications.dto.js';
@Injectable()
export class SellersService {
  constructor(
    @InjectRepository(SellerApplication)
    private readonly sellerApplicationRepository: Repository<SellerApplication>,

    private readonly dataSource: DataSource,
  ) {}

async createApplication(userId: string, dto: CreateSellerApplicationDto) {
  try {
    return await this.dataSource.transaction(async (manager) => {
      const applicationRepository =
        manager.getRepository(SellerApplication);

      const profileRepository = manager.getRepository(SellerProfile);

      const roleRepository = manager.getRepository(Role);

      const userRoleRepository = manager.getRepository(UserRole);

      // 1. Comprobar si ya tiene un perfil de vendedor.
      const existingProfile = await profileRepository.findOne({
        where: {
          user: {
            id: userId,
          },
        },
      });

      if (existingProfile) {
        throw new ConflictException(
          'Ya tienes un perfil de vendedor registrado.',
        );
      }

      // 2. Buscar el rol SELLER.
      const sellerRole = await roleRepository.findOne({
        where: {
          name: 'SELLER',
        },
      });

      if (!sellerRole) {
        throw new InternalServerErrorException(
          'No se encontró el rol SELLER.',
        );
      }

      // 3. Comprobar si ya tiene asignado el rol SELLER.
      const existingRole = await userRoleRepository.findOne({
        where: {
          userId,
          roleId: sellerRole.id,
        },
      });

      if (existingRole) {
        throw new ConflictException(
          'Ya tienes asignado el rol SELLER.',
        );
      }

      // 4. Comprobar si tiene una solicitud pendiente.
      const existingApplication = await applicationRepository.findOne({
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

      // 5. Comprobar si anteriormente tuvo una solicitud aprobada.
      const existingApprovedApplication =
        await applicationRepository.findOne({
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

      // 6. Crear la solicitud.
      const application = applicationRepository.create({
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
        await applicationRepository.save(application);

      return {
        message: 'Solicitud de vendedor registrada correctamente.',
        application: {
          id: savedApplication.id,
          businessName: savedApplication.businessName,
          status: savedApplication.status,
          createdAt: savedApplication.createdAt,
        },
      };
    });
  } catch (error) {
    // 7. Manejar duplicados detectados directamente por PostgreSQL.
    if (
      error instanceof Error &&
      'driverError' in error &&
      typeof error.driverError === 'object' &&
      error.driverError !== null &&
      'code' in error.driverError &&
      error.driverError.code === '23505'
    ) {
      throw new ConflictException(
        'Ya tienes una solicitud de vendedor pendiente.',
      );
    }

    throw error;
  }
}

  async getMyApplication(userId: string) {
    const application = await this.sellerApplicationRepository.findOne({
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


async getApplications(dto: GetSellerApplicationsDto) {
  const page = dto.page ?? 1;
  const limit = dto.limit ?? 10;

  const skip = (page - 1) * limit;

  const where: FindOptionsWhere<SellerApplication> = {};

  if (dto.status) {
    where.status = dto.status;
  }

  const [applications, total] =
    await this.sellerApplicationRepository.findAndCount({
      where,
      relations: {
        user: true,
        reviewedBy: true,
      },
      order: {
        createdAt: 'DESC',
      },
      skip,
      take: limit,
    });

  return {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    applications: applications.map((application) => ({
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
      applicant: {
        id: application.user.id,
        firstName: application.user.firstName,
        lastName: application.user.lastName,
        email: application.user.email,
      },
      reviewer: application.reviewedBy
        ? {
            id: application.reviewedBy.id,
            firstName: application.reviewedBy.firstName,
            lastName: application.reviewedBy.lastName,
          }
        : null,
    })),
  };
}


  async approveApplication(applicationId: string, reviewerId: string) {
    return this.dataSource.transaction(async (manager) => {
      const applicationRepository = manager.getRepository(SellerApplication);

      const profileRepository = manager.getRepository(SellerProfile);

      const roleRepository = manager.getRepository(Role);

      const userRoleRepository = manager.getRepository(UserRole);

      // 1. Buscar y bloquear la solicitud.
      const application = await applicationRepository.findOne({
        where: {
          id: applicationId,
        },
        relations: {
          user: true,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!application) {
        throw new NotFoundException('No se encontró la solicitud de vendedor.');
      }

      // 2. Comprobar que siga pendiente.
      if (application.status !== 'PENDING') {
        throw new ConflictException('Esta solicitud ya fue revisada.');
      }

      // 3. Comprobar que el usuario no tenga un perfil.
      const existingProfile = await profileRepository.findOne({
        where: {
          user: {
            id: application.user.id,
          },
        },
      });

      if (existingProfile) {
        throw new ConflictException(
          'El usuario ya tiene un perfil de vendedor.',
        );
      }

      // 4. Buscar el rol SELLER.
      const sellerRole = await roleRepository.findOne({
        where: {
          name: 'SELLER',
        },
      });

      if (!sellerRole) {
        throw new InternalServerErrorException('No se encontró el rol SELLER.');
      }

      // 5. Comprobar que no exista ya la asignación.
      const existingRole = await userRoleRepository.findOne({
        where: {
          userId: application.user.id,
          roleId: sellerRole.id,
        },
      });

      if (existingRole) {
        throw new ConflictException(
          'El usuario ya tiene asignado el rol SELLER.',
        );
      }

      // 6. Generar un slug único para la tienda.
      const baseSlug = application.businessName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      const slugPrefix = (baseSlug || 'tienda').slice(0, 143);

      const slug = `${slugPrefix}-${application.user.id}`;

      // 7. Crear el perfil del vendedor.
      const profile = profileRepository.create({
        user: {
          id: application.user.id,
        },
        businessName: application.businessName,
        slug,
        description: application.description,
        taxId: application.taxId,
        phone: application.phone,
        isVerified: false,
      });

      const savedProfile = await profileRepository.save(profile);

      // 8. Asignar el rol SELLER.
      const userRole = userRoleRepository.create({
        userId: application.user.id,
        roleId: sellerRole.id,
      });

      await userRoleRepository.save(userRole);

      // 9. Registrar la aprobación.
      application.status = 'APPROVED';
      application.reviewedBy = {
        id: reviewerId,
      } as User;
      application.reviewedAt = new Date();
      application.rejectionReason = null;

      await applicationRepository.save(application);

      // 10. Devolver el resultado.
      return {
        message: 'Solicitud aprobada correctamente.',
        application: {
          id: application.id,
          status: application.status,
          reviewedAt: application.reviewedAt,
        },
        sellerProfile: {
          id: savedProfile.id,
          businessName: savedProfile.businessName,
          slug: savedProfile.slug,
          isVerified: savedProfile.isVerified,
        },
      };
    });
  }

  async rejectApplication(
    applicationId: string,
    reviewerId: string,
    dto: RejectSellerApplicationDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const applicationRepository = manager.getRepository(SellerApplication);

      const application = await applicationRepository.findOne({
        where: { id: applicationId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!application) {
        throw new NotFoundException('No se encontró la solicitud de vendedor.');
      }

      if (application.status !== 'PENDING') {
        throw new ConflictException('Esta solicitud ya fue revisada.');
      }

      application.status = 'REJECTED';
      application.reviewedBy = { id: reviewerId } as User;
      application.reviewedAt = new Date();
      application.rejectionReason = dto.rejectionReason.trim();

      await applicationRepository.save(application);

      return {
        message: 'Solicitud rechazada correctamente.',
        application: {
          id: application.id,
          status: application.status,
          rejectionReason: application.rejectionReason,
          reviewedAt: application.reviewedAt,
        },
      };
    });
  }


}
