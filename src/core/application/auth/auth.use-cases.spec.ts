import { IUserRepository } from '../../domain/user/ports/IUserRepository';
import { IPasswordHasher } from '../ports/IPasswordHasher';
import { ITokenService, TokenPayload, AuthTokens } from '../ports/ITokenService';
import { User } from '../../domain/user/entities/User';
import { Role } from '../../domain/user/entities/Role';
import { RegisterCustomerUseCase, UserAlreadyExistsException } from './RegisterCustomerUseCase';
import { LoginUseCase, InvalidCredentialsException } from './LoginUseCase';
import { RefreshTokenUseCase, InvalidTokenException } from './RefreshTokenUseCase';
import { GetCurrentUserQuery } from './GetCurrentUserQuery';

class InMemoryUserRepository implements IUserRepository {
  private users: Map<string, User> = new Map();

  async findById(id: string): Promise<User | null> {
    return this.users.get(id) || null;
  }

  async findByEmail(email: string): Promise<User | null> {
    for (const user of this.users.values()) {
      if (user.email.value === email.toLowerCase()) {
        return user;
      }
    }
    return null;
  }

  async save(user: User): Promise<void> {
    this.users.set(user.id, user);
  }

  async delete(id: string): Promise<void> {
    this.users.delete(id);
  }
}

class FakePasswordHasher implements IPasswordHasher {
  async hash(plainText: string): Promise<string> {
    return `hashed_${plainText}`;
  }

  async compare(plainText: string, hashed: string): Promise<boolean> {
    return `hashed_${plainText}` === hashed;
  }
}

class FakeTokenService implements ITokenService {
  generateTokens(payload: TokenPayload): AuthTokens {
    return {
      accessToken: `access_${payload.sub}_${payload.role}`,
      refreshToken: `refresh_${payload.sub}`,
    };
  }

  verifyAccessToken(token: string): TokenPayload | null {
    if (token.startsWith('access_')) {
      const parts = token.split('_');
      return { sub: parts[1], email: 'user@test.com', role: parts[2] as Role };
    }
    return null;
  }

  verifyRefreshToken(token: string): TokenPayload | null {
    if (token.startsWith('refresh_')) {
      const parts = token.split('_');
      return { sub: parts[1], email: 'user@test.com', role: Role.CUSTOMER };
    }
    return null;
  }
}

describe('Auth Use Cases', () => {
  let userRepo: InMemoryUserRepository;
  let hasher: FakePasswordHasher;
  let tokenService: FakeTokenService;
  let idCounter = 1;
  const idGen = () => `user-${idCounter++}`;

  beforeEach(() => {
    userRepo = new InMemoryUserRepository();
    hasher = new FakePasswordHasher();
    tokenService = new FakeTokenService();
  });

  describe('RegisterCustomerUseCase', () => {
    it('should register a new customer successfully', async () => {
      const useCase = new RegisterCustomerUseCase(userRepo, hasher, tokenService, idGen);
      const result = await useCase.execute({
        email: 'test@example.com',
        password: 'Password123!',
        name: 'Test Customer',
        phone: '0812345678',
      });

      expect(result.user.email).toBe('test@example.com');
      expect(result.user.role).toBe(Role.CUSTOMER);
      expect(result.tokens.accessToken).toBeDefined();
      expect(result.tokens.refreshToken).toBeDefined();

      const saved = await userRepo.findByEmail('test@example.com');
      expect(saved).not.toBeNull();
    });

    it('should reject registration if email is already taken', async () => {
      const useCase = new RegisterCustomerUseCase(userRepo, hasher, tokenService, idGen);
      await useCase.execute({
        email: 'duplicate@example.com',
        password: 'Password123!',
        name: 'First User',
      });

      await expect(
        useCase.execute({
          email: 'duplicate@example.com',
          password: 'Password123!',
          name: 'Second User',
        }),
      ).rejects.toThrow(UserAlreadyExistsException);
    });
  });

  describe('LoginUseCase', () => {
    it('should authenticate user with valid credentials', async () => {
      const register = new RegisterCustomerUseCase(userRepo, hasher, tokenService, idGen);
      await register.execute({
        email: 'login@example.com',
        password: 'MyPassword123',
        name: 'Login User',
      });

      const login = new LoginUseCase(userRepo, hasher, tokenService);
      const result = await login.execute({
        email: 'login@example.com',
        password: 'MyPassword123',
      });

      expect(result.user.email).toBe('login@example.com');
      expect(result.tokens.accessToken).toBeDefined();
    });

    it('should reject invalid password', async () => {
      const register = new RegisterCustomerUseCase(userRepo, hasher, tokenService, idGen);
      await register.execute({
        email: 'login@example.com',
        password: 'MyPassword123',
        name: 'Login User',
      });

      const login = new LoginUseCase(userRepo, hasher, tokenService);
      await expect(
        login.execute({
          email: 'login@example.com',
          password: 'WrongPassword',
        }),
      ).rejects.toThrow(InvalidCredentialsException);
    });
  });

  describe('RefreshTokenUseCase', () => {
    it('should issue new tokens from a valid refresh token', async () => {
      const register = new RegisterCustomerUseCase(userRepo, hasher, tokenService, idGen);
      const reg = await register.execute({
        email: 'token@example.com',
        password: 'Password123',
        name: 'Token User',
      });

      const refresh = new RefreshTokenUseCase(userRepo, tokenService);
      const newTokens = await refresh.execute(reg.tokens.refreshToken);

      expect(newTokens.accessToken).toBeDefined();
      expect(newTokens.refreshToken).toBeDefined();
    });

    it('should reject invalid refresh token', async () => {
      const refresh = new RefreshTokenUseCase(userRepo, tokenService);
      await expect(refresh.execute('invalid-token')).rejects.toThrow(InvalidTokenException);
    });
  });

  describe('GetCurrentUserQuery', () => {
    it('should return user summary', async () => {
      const register = new RegisterCustomerUseCase(userRepo, hasher, tokenService, idGen);
      const reg = await register.execute({
        email: 'me@example.com',
        password: 'Password123',
        name: 'Me User',
      });

      const query = new GetCurrentUserQuery(userRepo);
      const profile = await query.execute(reg.user.id);

      expect(profile.email).toBe('me@example.com');
      expect(profile.name).toBe('Me User');
    });
  });
});
