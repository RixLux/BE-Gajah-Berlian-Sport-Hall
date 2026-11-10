import { JwtAuthGuard } from './JwtAuthGuard';
import { RolesGuard } from './RolesGuard';
import { ITokenService } from '../../../core/application/ports/ITokenService';
import { ExecutionContext, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../../../core/domain/user/entities/Role';

describe('Security Guards', () => {
  describe('JwtAuthGuard', () => {
    let guard: JwtAuthGuard;
    let mockTokenService: ITokenService;

    beforeEach(() => {
      mockTokenService = {
        generateTokens: jest.fn(),
        verifyAccessToken: jest.fn((token: string) => {
          if (token === 'valid-token') {
            return { sub: 'u-1', email: 'user@test.com', role: Role.CUSTOMER };
          }
          return null;
        }),
        verifyRefreshToken: jest.fn(),
      };
      guard = new JwtAuthGuard(mockTokenService);
    });

    it('should allow valid Bearer token and attach user to request', () => {
      const mockRequest = {
        headers: { authorization: 'Bearer valid-token' },
        user: undefined,
      };
      const context = {
        switchToHttp: () => ({ getRequest: () => mockRequest }),
      } as unknown as ExecutionContext;

      const allowed = guard.canActivate(context);
      expect(allowed).toBe(true);
      expect(mockRequest.user).toEqual({ sub: 'u-1', email: 'user@test.com', role: Role.CUSTOMER });
    });

    it('should throw UnauthorizedException if header is missing or invalid', () => {
      const contextNoHeader = {
        switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(contextNoHeader)).toThrow(UnauthorizedException);

      const contextInvalidToken = {
        switchToHttp: () => ({ getRequest: () => ({ headers: { authorization: 'Bearer bad-token' } }) }),
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(contextInvalidToken)).toThrow(UnauthorizedException);
    });
  });

  describe('RolesGuard', () => {
    let guard: RolesGuard;
    let mockReflector: Reflector;

    beforeEach(() => {
      mockReflector = {
        getAllAndOverride: jest.fn(),
      } as unknown as Reflector;
      guard = new RolesGuard(mockReflector);
    });

    it('should allow access if user has required role', () => {
      (mockReflector.getAllAndOverride as jest.Mock).mockReturnValue([Role.ADMIN]);

      const mockRequest = {
        user: { sub: 'u-admin', role: Role.ADMIN },
      };
      const context = {
        switchToHttp: () => ({ getRequest: () => mockRequest }),
        getHandler: () => {},
        getClass: () => {},
      } as unknown as ExecutionContext;

      expect(guard.canActivate(context)).toBe(true);
    });

    it('should throw ForbiddenException if user lacks required role', () => {
      (mockReflector.getAllAndOverride as jest.Mock).mockReturnValue([Role.ADMIN]);

      const mockRequest = {
        user: { sub: 'u-cust', role: Role.CUSTOMER },
      };
      const context = {
        switchToHttp: () => ({ getRequest: () => mockRequest }),
        getHandler: () => {},
        getClass: () => {},
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });
  });
});
