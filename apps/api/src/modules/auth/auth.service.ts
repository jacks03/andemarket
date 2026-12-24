import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import argon2 from 'argon2';

import { UsersService } from '../users/users.service.js';

import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(data: RegisterDto) {
    return this.usersService.register(data);
  }

  async login(data: LoginDto) {
    // 1. Buscar usuario y roles.
    const result = await this.usersService.findByEmailForAuth(
      data.email,
    );

    if (!result) {
      throw new UnauthorizedException(
        'Correo electrónico o contraseña incorrectos.',
      );
    }

    const { user, roles } = result;

    // 2. Verificar si el usuario está activo.
    if (!user.isActive) {
      throw new UnauthorizedException(
        'Correo electrónico o contraseña incorrectos.',
      );
    }

    // 3. Verificar contraseña con Argon2.
    const passwordIsValid = await argon2.verify(
      user.passwordHash,
      data.password,
    );

    if (!passwordIsValid) {
      throw new UnauthorizedException(
        'Correo electrónico o contraseña incorrectos.',
      );
    }

    // 4. Preparar información pública del usuario.
    const payload = {
      sub: user.id,
      email: user.email,
      roles,
    };

    // 5. Generar access token.
    const accessToken = await this.jwtService.signAsync(
      payload,
    );

    // 6. Devolver respuesta pública.
    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.configService.get<string>(
        'JWT_ACCESS_EXPIRES_IN',
      ),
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
}