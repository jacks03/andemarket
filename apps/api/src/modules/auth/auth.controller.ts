import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import type { Request, Response } from 'express';

import { AuthService } from './auth.service.js';

import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';

import { JwtAuthGuard } from './guards/jwt-auth.guard.js';

import { RolesGuard } from '../roles/guards/roles.guard.js';
import { Roles } from '../roles/decorators/roles.decorator.js';

import type { AuthenticatedRequest } from './guards/jwt-auth.guard.js';

const REFRESH_COOKIE_NAME = 'andemarket_refresh';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  private getCookieOptions() {
    return {
      httpOnly: true,
      secure: this.configService.get<string>('NODE_ENV') === 'production',
      sameSite: 'lax' as const,
      path: '/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    };
  }

  private validateOrigin(request: Request) {
    const origin = request.headers.origin;

    const frontendUrl = this.configService
      .getOrThrow<string>('FRONTEND_URL')
      .replace(/\/$/, '');

    if (origin !== frontendUrl) {
      throw new ForbiddenException('Origen de solicitud no autorizado.');
    }
  }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() loginDto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(loginDto);

    response.cookie(
      REFRESH_COOKIE_NAME,
      result.refreshToken,
      this.getCookieOptions(),
    );

    const { refreshToken, ...publicResult } = result;

    return publicResult;
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.validateOrigin(request);

    const refreshToken = request.cookies?.[REFRESH_COOKIE_NAME];

    if (!refreshToken) {
      throw new UnauthorizedException(
        'La sesión no es válida. Inicia sesión nuevamente.',
      );
    }

    const result = await this.authService.refresh(refreshToken);

    response.cookie(
      REFRESH_COOKIE_NAME,
      result.refreshToken,
      this.getCookieOptions(),
    );

    const { refreshToken: newRefreshToken, ...publicResult } = result;

    return publicResult;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.validateOrigin(request);

    const refreshToken = request.cookies?.[REFRESH_COOKIE_NAME];

    await this.authService.logout(refreshToken);

    response.clearCookie(REFRESH_COOKIE_NAME, this.getCookieOptions());

    return {
      message: 'Sesión cerrada correctamente.',
    };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getProfile(@Req() request: AuthenticatedRequest) {
    return {
      user: request.user,
    };
  }
  @Get('admin-test')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  adminTest() {
    return {
      message: 'Acceso autorizado para ADMIN.',
    };
  }
}
