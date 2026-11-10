import { Role } from '../../../domain/user/entities/Role';
import { AuthTokens } from '../../ports/ITokenService';

export interface RegisterCommand {
  email: string;
  password: string;
  name: string;
  phone?: string | null;
}

export interface LoginCommand {
  email: string;
  password: string;
}

export interface UserSummaryDto {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  role: Role;
}

export interface AuthResultDto {
  user: UserSummaryDto;
  tokens: AuthTokens;
}
