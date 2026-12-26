import {
  Injectable,
  UnauthorizedException,
  InternalServerErrorException,
} from '@nestjs/common';

import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

import { DataSource, EntityManager, IsNull } from 'typeorm';

import { createHash, randomUUID } from 'node:crypto';
import argon2 from 'argon2';

import { UsersService } from '../users/users.service.js';
import { User } from '../users/entities/user.entity.js';
import { UserRole } from '../users/entities/user-role.entity.js';

import { RefreshSession } from './entities/refresh-session.entity.js';

import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';

interface RefreshTokenPayload {
  sub: string;
  jti: string;
  type: 'refresh';
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
  ) {}

  async register(data: RegisterDto) {
    return this.usersService.register(data);
  }

  async login(data: LoginDto) {
    const result = await this.usersService.findByEmailForAuth(data.email);

    if (!result) {
      throw new UnauthorizedException(
        'Correo electrónico o contraseña incorrectos.',
      );
    }

    const { user, roles } = result;

    if (!user.isActive) {
      throw new UnauthorizedException(
        'Correo electrónico o contraseña incorrectos.',
      );
    }

    const passwordIsValid = await argon2.verify(
      user.passwordHash,
      data.password,
    );

    if (!passwordIsValid) {
      throw new UnauthorizedException(
        'Correo electrónico o contraseña incorrectos.',
      );
    }

    const familyId = randomUUID();

    const refreshToken = await this.dataSource.transaction(
      async (manager) => {
      return this.createRefreshToken(
        manager, 
        user, 
        familyId,
      );
    },
  );

    const accessToken = await this.createAccessToken(
      user.id,
      user.email,
      roles,
    );

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.configService.get<string>('JWT_ACCESS_EXPIRES_IN'),
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        roles,
      },
    };
  }

  async refresh(refreshToken: string) {
    const payload = await this.verifyRefreshToken(refreshToken);

    const tokenHash = this.hashToken(refreshToken);
    const now = new Date();

    const result = await this.dataSource.transaction(async (manager) => {
      const sessionRepository = manager.getRepository(RefreshSession);

      const session = await sessionRepository.findOne({
        where: {
          tokenId: payload.jti,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!session || session.tokenHash !== tokenHash) {
        return { status: 'invalid' as const };
      }

      if (session.revokedAt) {
        await sessionRepository.update(
          {
            familyId: session.familyId,
            revokedAt: IsNull(),
          },
          {
            revokedAt: now,
          },
        );

        return { status: 'reused' as const };
      }

      if (session.expiresAt <= now) {
        return { status: 'invalid' as const };
      }

      const userRepository = manager.getRepository(User);

      const user = await userRepository.findOne({
        where: {
          id: payload.sub,
        },
      });

      if (!user || !user.isActive) {
        await sessionRepository.update(
          {
            familyId: session.familyId,
            revokedAt: IsNull(),
          },
          {
            revokedAt: now,
          },
        );

        return { status: 'invalid' as const };
      }

      const userRoles = await manager.getRepository(UserRole).find({
        where: {
          userId: user.id,
        },
        relations: {
          role: true,
        },
      });

      const roles = userRoles.map((userRole) => userRole.role.name);

      session.revokedAt = now;
      await sessionRepository.save(session);

      const newRefreshToken = await this.createRefreshToken(
        manager,
        user,
        session.familyId,
      );

      const newAccessToken = await this.createAccessToken(
        user.id,
        user.email,
        roles,
      );

      return {
        status: 'success' as const,
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        tokenType: 'Bearer',
        expiresIn: this.configService.get<string>('JWT_ACCESS_EXPIRES_IN'),
        user: {
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          phone: user.phone,
          roles,
        },
      };
    });

    if (result.status !== 'success') {
      throw new UnauthorizedException(
        'La sesión no es válida. Inicia sesión nuevamente.',
      );
    }

    return result;
  }

  async logout(refreshToken?: string) {
    if (!refreshToken) {
      return;
    }

    let payload: RefreshTokenPayload;

    try {
      payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(
        refreshToken,
        {
          secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
          ignoreExpiration: true,
        },
      );
    } catch {
      return;
    }

    if (!payload.sub || !payload.jti || payload.type !== 'refresh') {
      return;
    }

    const tokenHash = this.hashToken(refreshToken);
    const now = new Date();

    await this.dataSource.transaction(async (manager) => {
      const sessionRepository = manager.getRepository(RefreshSession);

      const session = await sessionRepository.findOne({
        where: {
          tokenId: payload.jti,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!session || session.tokenHash !== tokenHash || session.revokedAt) {
        return;
      }

      session.revokedAt = now;
      await sessionRepository.save(session);
    });
  }

  private async createAccessToken(
    userId: string,
    email: string,
    roles: string[],
  ) {
    return this.jwtService.signAsync({
      sub: userId,
      email,
      roles,
    });
  }

  private async createRefreshToken(
    manager: EntityManager,
    user: User,
    familyId: string,
  ) {
    const tokenId = randomUUID();

    const refreshToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        jti: tokenId,
        type: 'refresh',
      },
      {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.configService.getOrThrow<string>(
          'JWT_REFRESH_EXPIRES_IN',
        ) as JwtSignOptions['expiresIn'],
      },
    );

    const decoded = this.jwtService.decode(refreshToken);

    if (
      !decoded ||
      typeof decoded === 'string' ||
      typeof decoded.exp !== 'number'
    ) {
      throw new InternalServerErrorException(
        'No se pudo determinar la expiración de la sesión.',
      );
    }

    const sessionRepository = manager.getRepository(RefreshSession);

    const session = sessionRepository.create({
      user,
      tokenId,
      familyId,
      tokenHash: this.hashToken(refreshToken),
      expiresAt: new Date(decoded.exp * 1000),
      revokedAt: null,
    });

    await sessionRepository.save(session);

    return refreshToken;
  }

  private async verifyRefreshToken(
    refreshToken: string,
  ): Promise<RefreshTokenPayload> {
    try {
      const payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(
        refreshToken,
        {
          secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
        },
      );

      if (!payload.sub || !payload.jti || payload.type !== 'refresh') {
        throw new UnauthorizedException();
      }

      return payload;
    } catch {
      throw new UnauthorizedException(
        'La sesión no es válida. Inicia sesión nuevamente.',
      );
    }
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }
}
