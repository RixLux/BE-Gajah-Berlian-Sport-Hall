import { IUserRepository } from '../../domain/user/ports/IUserRepository';
import { IPasswordHasher } from '../ports/IPasswordHasher';
import { ITokenService } from '../ports/ITokenService';
import { Email } from '../../domain/user/value-objects/Email';
import { User } from '../../domain/user/entities/User';
import { Role } from '../../domain/user/entities/Role';
import { RegisterCommand, AuthResultDto } from './dtos/AuthDtos';
import { DomainException } from '../../domain/common/DomainException';

export class UserAlreadyExistsException extends DomainException {
  constructor(email: string) {
    super(`A user with email "${email}" already exists.`, 'USER_ALREADY_EXISTS');
  }
}

export class RegisterCustomerUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly tokenService: ITokenService,
    private readonly idGenerator: () => string,
  ) {}

  async execute(command: RegisterCommand): Promise<AuthResultDto> {
    const email = Email.create(command.email);

    const existing = await this.userRepository.findByEmail(email.value);
    if (existing) {
      throw new UserAlreadyExistsException(email.value);
    }

    if (!command.password || command.password.length < 8) {
      throw new DomainException('Password must be at least 8 characters long.', 'INVALID_PASSWORD');
    }

    const passwordHash = await this.passwordHasher.hash(command.password);
    const id = this.idGenerator();

    const user = User.create(
      id,
      email,
      passwordHash,
      command.name,
      Role.CUSTOMER,
      command.phone,
    );

    await this.userRepository.save(user);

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
