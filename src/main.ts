import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './presentation/http/common/AllExceptionsFilter';
import { ResponseInterceptor } from './presentation/http/common/ResponseInterceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  // Helmet Security Headers
  app.use(
    helmet({
      contentSecurityPolicy: process.env.NODE_ENV === 'production' ? undefined : false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  const prefix = configService.get<string>('API_PREFIX', 'api/v1');
  app.setGlobalPrefix(prefix);

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Global exception filter and response envelope
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());

  // CORS configuration
  const corsOrigin = configService.get<string>('CORS_ORIGIN', 'http://localhost:5173');
  app.enableCors({
    origin: corsOrigin.split(',').map((origin) => origin.trim()),
    credentials: true,
  });

  // Swagger OpenAPI 3.0 Documentation
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Gajah Berlian Sport Hall API')
    .setDescription(
      'Enterprise booking, scheduling, and payment management backend for Gajah Berlian Sport Hall.',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'Authorization',
        description: 'Enter your JWT access token',
        in: 'header',
      },
      'bearer',
    )
    .addTag('Authentication', 'Customer and administrator authentication')
    .addTag('Venues', 'Sports hall venue details')
    .addTag('Courts', 'Badminton court directory and details')
    .addTag('Availability', 'Real-time slot availability matrix')
    .addTag('Bookings', 'Court booking reservation pipeline')
    .addTag('Payments', 'Midtrans Snap & QRIS payment instructions')
    .addTag('Webhooks', 'Asynchronous Midtrans payment callbacks')
    .addTag('Admin', 'Administrative controls, metrics, and court maintenance')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  const port = configService.get<number>('PORT', 3000);
  await app.listen(port);
  console.log(`🚀 Gajah Berlian Backend running on port ${port} with prefix /${prefix}`);
  console.log(`📚 Interactive Swagger documentation available at http://localhost:${port}/api/docs`);
}

bootstrap();
