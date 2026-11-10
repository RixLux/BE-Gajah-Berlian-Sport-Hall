import { BcryptPasswordHasher } from './BcryptPasswordHasher';
import { JwtTokenService } from './JwtTokenService';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Role } from '../../core/domain/user/entities/Role';

describe('Auth Infrastructure', () => {
  describe('BcryptPasswordHasher', () => {
    let hasher: BcryptPasswordHasher;

    beforeEach(() => {
      hasher = new BcryptPasswordHasher();
    });

    it('should hash a password and verify correctly', async () => {
      const password = 'SuperSecretPassword123!';
      const hash = await hasher.hash(password);

      expect(hash).not.toBe(password);
      expect(hash.startsWith('$2')).toBe(true);

      const isValid = await hasher.compare(password, hash);
      expect(isValid).toBe(true);

      const isInvalid = await hasher.compare('WrongPassword', hash);
      expect(isInvalid).toBe(false);
    });
  });

  describe('JwtTokenService', () => {
    let tokenService: JwtTokenService;

    beforeEach(() => {
      const jwtService = new JwtService({});
      const configService = {
        get: jest.fn((key: string, defaultValue: string) => {
          if (key === 'JWT_ACCESS_SECRET') return 'test_access_secret_1234567890';
          if (key === 'JWT_REFRESH_SECRET') return 'test_refresh_secret_0987654321';
          return defaultValue;
        }),
      } as unknown as ConfigService;

      tokenService = new JwtTokenService(jwtService, configService);
    });

    it('should generate valid access and refresh tokens', () => {
      const tokens = tokenService.generateTokens({
        sub: 'user-123',
        email: 'user@example.com',
        role: Role.CUSTOMER,
      });

      expect(tokens.accessToken).toBeDefined();
      expect(tokens.refreshToken).toBeDefined();

      const decodedAccess = tokenService.verifyAccessToken(tokens.accessToken);
      expect(decodedAccess).not.toBeNull();
      expect(decodedAccess?.sub).toBe('user-123');
      expect(decodedAccess?.email).toBe('user@example.com');
      expect(decodedAccess?.role).toBe(Role.CUSTOMER);

      const decodedRefresh = tokenService.verifyRefreshToken(tokens.refreshToken);
      expect(decodedRefresh).not.toBeNull();
      expect(decodedRefresh?.sub).toBe('user-123');
    });

    it('should return null for tampered token', () => {
      expect(tokenService.verifyAccessToken('invalid.token.here')).toBeNull();
      expect(tokenService.verifyRefreshToken('invalid.token.here')).toBeNull();
    });
  });
});
