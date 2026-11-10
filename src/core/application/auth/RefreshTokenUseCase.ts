import { IUserRepository } from '../../domain/user/ports/IUserRepository';
import { ITokenService, AuthTokens } from '../ports/ITokenService';
import { DomainException } from '../../domain/common/DomainException';

export class InvalidTokenException extends DomainException {
  constructor(message = 'Invalid or expired refresh token.') {
    super(message, 'INVALID_TOKEN');
  }
}

export class RefreshTokenUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly tokenService: ITokenService,
  ) {}

  async execute(refreshToken: string): Promise<AuthTokens> {
    const payload = this.tokenService.verifyRefreshToken(refreshToken);
    if (!payload) {
      throw new InvalidTokenException();
    }

    const user = await this.userRepository.findById(payload.sub);
    if (!user) {
      throw new InvalidTokenException('User account no longer exists.');
    }

    return this.tokenService.generateTokens({
      sub: user.id,
      email: user.email.value,
      role: user.role,
    });
  }
}
