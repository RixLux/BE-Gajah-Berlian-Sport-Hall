import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { BcryptPasswordHasher } from './BcryptPasswordHasher';
import { JwtTokenService } from './JwtTokenService';
import { PASSWORD_HASHER } from '../../core/application/ports/IPasswordHasher';
import { TOKEN_SERVICE } from '../../core/application/ports/ITokenService';

@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [
    {
      provide: PASSWORD_HASHER,
      useClass: BcryptPasswordHasher,
    },
    {
      provide: TOKEN_SERVICE,
      useClass: JwtTokenService,
    },
    BcryptPasswordHasher,
    JwtTokenService,
  ],
  exports: [PASSWORD_HASHER, TOKEN_SERVICE, BcryptPasswordHasher, JwtTokenService],
})
export class AuthInfrastructureModule {}
