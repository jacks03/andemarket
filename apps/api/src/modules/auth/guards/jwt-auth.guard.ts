import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { 
  UsersService 
} from '../../users/users.service.js';

import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  roles: string[];
}

export interface AuthenticatedRequest extends Request {
  user: AccessTokenPayload;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
  private readonly jwtService: JwtService,
  private readonly usersService: UsersService,
) {}

  async canActivate(
  context: ExecutionContext,
): Promise<boolean> {
  const request = context
    .switchToHttp()
    .getRequest<AuthenticatedRequest>();

  const authorization = request.headers.authorization;

  if (!authorization) {
    throw new UnauthorizedException(
      'Token de autenticación requerido.',
    );
  }

  const match = authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    throw new UnauthorizedException(
      'Formato de token inválido.',
    );
  }

  try {
    const payload =
      await this.jwtService.verifyAsync<AccessTokenPayload>(
        match[1],
      );

    if (
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      !Array.isArray(payload.roles) ||
      !payload.roles.every((role) => typeof role === 'string')
    ) {
      throw new UnauthorizedException(
        'Token inválido.',
      );
    }

    // Comprobar que el usuario exista y siga activo.
    const activeUser = await this.usersService.findActiveById(
      payload.sub,
    );

    if (!activeUser) {
      throw new UnauthorizedException(
        'Usuario inexistente o inactivo.',
      );
    }

    // Utilizar los datos y roles actuales de PostgreSQL.
    request.user = {
      sub: activeUser.id,
      email: activeUser.email,
      roles: activeUser.roles,
    };

    return true;
  } catch {
    throw new UnauthorizedException(
      'Token inválido, expirado o usuario inactivo.',
    );
  }
}
}