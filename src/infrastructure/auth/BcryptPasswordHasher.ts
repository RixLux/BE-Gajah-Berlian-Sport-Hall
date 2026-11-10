import { Injectable } from '@nestjs/common';
import { IPasswordHasher } from '../../core/application/ports/IPasswordHasher';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class BcryptPasswordHasher implements IPasswordHasher {
  private static readonly SALT_ROUNDS = 10;

  async hash(plainText: string): Promise<string> {
    return bcrypt.hash(plainText, BcryptPasswordHasher.SALT_ROUNDS);
  }

  async compare(plainText: string, hashed: string): Promise<boolean> {
    return bcrypt.compare(plainText, hashed);
  }
}
