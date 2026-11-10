import { Injectable, CanActivate, ExecutionContext, Inject } from '@nestjs/common';
import { ITokenService, TOKEN_SERVICE } from '../../../core/application/ports/ITokenService';

@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(
    @Inject(TOKEN_SERVICE)
    private readonly tokenService: ITokenService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const payload = this.tokenService.verifyAccessToken(token);
      if (payload) {
        request.user = payload;
      }
    }

    return true;
  }
}
