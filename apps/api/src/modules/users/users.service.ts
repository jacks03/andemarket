import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';

import { DataSource } from 'typeorm';
import argon2 from 'argon2';

import { User } from './entities/user.entity.js';
import { UserRole } from './entities/user-role.entity.js';
import { Role } from '../roles/entities/role.entity.js';



interface RegisterUserInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone?: string | null;
}

@Injectable()
export class UsersService {
  constructor(private readonly dataSource: DataSource) {}

  async register(data: RegisterUserInput) {
    const email = data.email.trim().toLowerCase();

    try {
      return await this.dataSource.transaction(async (manager) => {
        const userRepository = manager.getRepository(User);
        const roleRepository = manager.getRepository(Role);
        const userRoleRepository = manager.getRepository(UserRole);

        // 1. Comprobar si el correo ya está registrado.
        const existingUser = await userRepository.findOne({
          where: { email },
        });

        if (existingUser) {
          throw new ConflictException(
            'Este correo electrónico ya está registrado.',
          );
        }

        // 2. Buscar el rol predeterminado.
        const buyerRole = await roleRepository.findOne({
          where: { name: 'BUYER' },
        });

        if (!buyerRole) {
          throw new InternalServerErrorException(
            'No se encontró el rol BUYER.',
          );
        }

        // 3. Generar el hash de la contraseña.
        const passwordHash = await argon2.hash(data.password);

        // 4. Crear el usuario.
        const user = userRepository.create({
          firstName: data.firstName.trim(),
          lastName: data.lastName.trim(),
          email,
          passwordHash,
          phone: data.phone?.trim() || null,
        });

        const savedUser = await userRepository.save(user);

        // 5. Asignar el rol BUYER.
        const userRole = userRoleRepository.create({
          userId: savedUser.id,
          roleId: buyerRole.id,
        });

        await userRoleRepository.save(userRole);

        // 6. Devolver únicamente información pública.
        return {
          id: savedUser.id,
          firstName: savedUser.firstName,
          lastName: savedUser.lastName,
          email: savedUser.email,
          phone: savedUser.phone,
          isActive: savedUser.isActive,
          createdAt: savedUser.createdAt,
          roles: [buyerRole.name],
        };
      });
    } catch (error) {
      // PostgreSQL: código 23505 = violación de UNIQUE.
      const databaseError = error as {
        driverError?: { code?: string };
      };

      if (databaseError.driverError?.code === '23505') {
        throw new ConflictException(
          'Este correo electrónico ya está registrado.',
        );
      }

      throw error;
    }
  }
  async findByEmailForAuth(email: string) {
    const normalizedEmail = email.trim().toLowerCase();

    // Recuperar el usuario incluyendo el hash protegido.
    const user = await this.dataSource
      .getRepository(User)
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', {
        email: normalizedEmail,
      })
      .getOne();

    if (!user) {
      return null;
    }

    // Recuperar los roles asignados al usuario.
    const userRoles = await this.dataSource.getRepository(UserRole).find({
      where: {
        userId: user.id,
      },
      relations: {
        role: true,
      },
    });

    return {
      user,
      roles: userRoles.map((userRole) => userRole.role.name),
    };
  }
  async findActiveById(userId: string) {
    const user = await this.dataSource.getRepository(User).findOne({
      where: {
        id: userId,
        isActive: true,
      },
    });

    if (!user) {
      return null;
    }

    const userRoles = await this.dataSource.getRepository(UserRole).find({
      where: {
        userId: user.id,
      },
      relations: {
        role: true,
      },
    });

    return {
      id: user.id,
      email: user.email,
      roles: userRoles.map((userRole) => userRole.role.name),
    };
  }
}
