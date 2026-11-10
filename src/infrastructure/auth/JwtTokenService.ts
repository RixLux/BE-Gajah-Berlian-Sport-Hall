import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ITokenService,
  TokenPayload,
  AuthTokens,
} from '../../core/application/ports/ITokenService';
import { Role } from '../../core/domain/user/entities/Role';

@Injectable()
export class JwtTokenService implements ITokenService {
  private readonly logger = new Logger(JwtTokenService.name);
  private accessSecret: string;
  private accessExpiresIn: string;
  private refreshSecret: string;
  private refreshExpiresIn: string;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    this.accessSecret = this.configService.get<string>(
      'JWT_ACCESS_SECRET',
      'default_jwt_access_secret_key_1234567890',
    );
    this.accessExpiresIn = this.configService.get<string>(
      'JWT_ACCESS_EXPIRATION',
      '15m',
    );
    this.refreshSecret = this.configService.get<string>(
      'JWT_REFRESH_SECRET',
      'default_jwt_refresh_secret_key_0987654321',
    );
    this.refreshExpiresIn = this.configService.get<string>(
      'JWT_REFRESH_EXPIRATION',
      '7d',
    );
  }

  generateTokens(payload: TokenPayload): AuthTokens {
    const rawPayload = {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
    };

    const accessToken = this.jwtService.sign(rawPayload, {
      secret: this.accessSecret,
      expiresIn: this.accessExpiresIn as any,
    });

    const refreshToken = this.jwtService.sign(rawPayload, {
      secret: this.refreshSecret,
      expiresIn: this.refreshExpiresIn as any,
    });

    return {
      accessToken,
      refreshToken,
    };
  }

  verifyAccessToken(token: string): TokenPayload | null {
    try {
      const decoded = this.jwtService.verify(token, {
        secret: this.accessSecret,
      });
      return {
        sub: decoded.sub,
        email: decoded.email,
        role: decoded.role as Role,
      };
    } catch (e: any) {
      this.logger.debug(`Invalid access token: ${e.message}`);
      return null;
    }
  }

  verifyRefreshToken(token: string): TokenPayload | null {
    try {
      const decoded = this.jwtService.verify(token, {
        secret: this.refreshSecret,
      });
      return {
        sub: decoded.sub,
        email: decoded.email,
        role: decoded.role as Role,
      };
    } catch (e: any) {
      this.logger.debug(`Invalid refresh token: ${e.message}`);
      return null;
    }
  }
}
