import { IUserRepository } from '../../domain/user/ports/IUserRepository';
import { UserSummaryDto } from './dtos/AuthDtos';
import { DomainException } from '../../domain/common/DomainException';

export class GetCurrentUserQuery {
  constructor(private readonly userRepository: IUserRepository) {}

  async execute(userId: string): Promise<UserSummaryDto> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new DomainException('User not found.', 'USER_NOT_FOUND');
    }

    return {
      id: user.id,
      email: user.email.value,
      name: user.name,
      phone: user.phone,
      role: user.role,
    };
  }
}
