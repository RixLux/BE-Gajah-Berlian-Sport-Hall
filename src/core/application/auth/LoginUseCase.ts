import { IUserRepository } from '../../domain/user/ports/IUserRepository';
import { IPasswordHasher } from '../ports/IPasswordHasher';
import { ITokenService } from '../ports/ITokenService';
import { Email } from '../../domain/user/value-objects/Email';
import { LoginCommand, AuthResultDto } from './dtos/AuthDtos';
import { DomainException } from '../../domain/common/DomainException';

export class InvalidCredentialsException extends DomainException {
  constructor() {
    super('Invalid email or password.', 'INVALID_CREDENTIALS');
  }
}

export class LoginUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly tokenService: ITokenService,
  ) {}

  async execute(command: LoginCommand): Promise<AuthResultDto> {
    const email = Email.create(command.email);
    const user = await this.userRepository.findByEmail(email.value);

    if (!user) {
      throw new InvalidCredentialsException();
    }

    const isPasswordValid = await this.passwordHasher.compare(command.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new InvalidCredentialsException();
    }

    const tokens = this.tokenService.generateTokens({
      sub: user.id,
      email: user.email.value,
      role: user.role,
    });

    return {
      user: {
        id: user.id,
        email: user.email.value,
        name: user.name,
        phone: user.phone,
        role: user.role,
      },
      tokens,
    };
  }
}
