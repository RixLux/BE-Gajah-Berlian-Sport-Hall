import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IUserRepository, USER_REPOSITORY } from '../../../core/domain/user/ports/IUserRepository';
import { IPasswordHasher, PASSWORD_HASHER } from '../../../core/application/ports/IPasswordHasher';
import { ITokenService, TOKEN_SERVICE, TokenPayload } from '../../../core/application/ports/ITokenService';
import { RegisterCustomerUseCase } from '../../../core/application/auth/RegisterCustomerUseCase';
import { LoginUseCase } from '../../../core/application/auth/LoginUseCase';
import { RefreshTokenUseCase } from '../../../core/application/auth/RefreshTokenUseCase';
import { GetCurrentUserQuery } from '../../../core/application/auth/GetCurrentUserQuery';
import { RegisterRequestDto, LoginRequestDto, RefreshTokenRequestDto } from '../dtos/AuthRequests';
import { JwtAuthGuard } from '../guards/JwtAuthGuard';
import { CurrentUser } from '../common/CurrentUser.decorator';
import * as crypto from 'crypto';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  private readonly registerUseCase: RegisterCustomerUseCase;
  private readonly loginUseCase: LoginUseCase;
  private readonly refreshTokenUseCase: RefreshTokenUseCase;
  private readonly getCurrentUserQuery: GetCurrentUserQuery;

  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: IPasswordHasher,
    @Inject(TOKEN_SERVICE)
    private readonly tokenService: ITokenService,
  ) {
    this.registerUseCase = new RegisterCustomerUseCase(
      this.userRepository,
      this.passwordHasher,
      this.tokenService,
      () => crypto.randomUUID(),
    );
    this.loginUseCase = new LoginUseCase(
      this.userRepository,
      this.passwordHasher,
      this.tokenService,
    );
    this.refreshTokenUseCase = new RefreshTokenUseCase(
      this.userRepository,
      this.tokenService,
    );
    this.getCurrentUserQuery = new GetCurrentUserQuery(this.userRepository);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('register')
  @ApiOperation({ summary: 'Register a new customer account' })
  @ApiResponse({ status: 201, description: 'Customer registered successfully' })
  async register(@Body() dto: RegisterRequestDto) {
    return this.registerUseCase.execute(dto);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate user with email and password' })
  @ApiResponse({ status: 200, description: 'Login successful, returns JWT tokens' })
  async login(@Body() dto: LoginRequestDto) {
    return this.loginUseCase.execute(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token using refresh token' })
  @ApiResponse({ status: 200, description: 'New token pair generated' })
  async refresh(@Body() dto: RefreshTokenRequestDto) {
    return this.refreshTokenUseCase.execute(dto.refreshToken);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Retrieve currently authenticated user profile' })
  @ApiResponse({ status: 200, description: 'User profile returned' })
  async me(@CurrentUser() user: TokenPayload) {
    return this.getCurrentUserQuery.execute(user.sub);
  }
}
