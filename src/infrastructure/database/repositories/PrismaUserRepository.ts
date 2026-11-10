import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { IUserRepository } from '../../../core/domain/user/ports/IUserRepository';
import { User } from '../../../core/domain/user/entities/User';
import { Email } from '../../../core/domain/user/value-objects/Email';
import { Role } from '../../../core/domain/user/entities/Role';
import { User as PrismaUser } from '@prisma/client';

@Injectable()
export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaService) {}

  private toDomain(prismaUser: PrismaUser): User {
    return User.create(
      prismaUser.id,
      Email.create(prismaUser.email),
      prismaUser.passwordHash,
      prismaUser.name,
      prismaUser.role as Role,
      prismaUser.phone,
      prismaUser.createdAt,
      prismaUser.updatedAt,
    );
  }

  async findById(id: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    return user ? this.toDomain(user) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
    return user ? this.toDomain(user) : null;
  }

  async save(user: User): Promise<void> {
    await this.prisma.user.upsert({
      where: { id: user.id },
      create: {
        id: user.id,
        email: user.email.value,
        passwordHash: user.passwordHash,
        name: user.name,
        phone: user.phone,
        role: user.role,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      update: {
        email: user.email.value,
        passwordHash: user.passwordHash,
        name: user.name,
        phone: user.phone,
        role: user.role,
        updatedAt: user.updatedAt,
      },
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.user.delete({ where: { id } });
  }
}
