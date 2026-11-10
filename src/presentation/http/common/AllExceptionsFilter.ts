import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { DomainException } from '../../../core/domain/common/DomainException';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let code = 'INTERNAL_SERVER_ERROR';

    if (exception instanceof DomainException) {
      code = exception.code;
      message = exception.message;

      switch (exception.code) {
        case 'SLOT_UNAVAILABLE':
        case 'USER_ALREADY_EXISTS':
        case 'BOOKING_ALREADY_CONFIRMED':
          status = HttpStatus.CONFLICT;
          break;
        case 'INVALID_CREDENTIALS':
        case 'INVALID_TOKEN':
          status = HttpStatus.UNAUTHORIZED;
          break;
        case 'UNAUTHORIZED':
          status = HttpStatus.FORBIDDEN;
          break;
        case 'USER_NOT_FOUND':
        case 'COURT_NOT_FOUND':
        case 'VENUE_NOT_FOUND':
        case 'BOOKING_NOT_FOUND':
        case 'PAYMENT_NOT_FOUND':
          status = HttpStatus.NOT_FOUND;
          break;
        case 'INVALID_BOOKING_DURATION':
        case 'PAST_DATE_BOOKING':
        case 'INVALID_OPERATING_HOURS':
        case 'INVALID_EMAIL':
        case 'INVALID_PASSWORD':
        case 'INVALID_STATUS_TRANSITION':
          status = HttpStatus.UNPROCESSABLE_ENTITY;
          break;
        case 'BEFORE_OPENING_HOURS':
        case 'INVALID_DATE':
        case 'INVALID_SIGNATURE':
          status = HttpStatus.BAD_REQUEST;
          break;
        default:
          status = HttpStatus.BAD_REQUEST;
      }
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const resObj = res as Record<string, any>;
        message = Array.isArray(resObj.message) ? resObj.message.join(', ') : resObj.message || exception.message;
        code = resObj.error || 'HTTP_EXCEPTION';
      }
    } else if (exception instanceof Error) {
      this.logger.error(`Unhandled error on ${request.method} ${request.url}: ${exception.message}`, exception.stack);
      message = process.env.NODE_ENV === 'development' ? exception.message : 'Internal server error';
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      code,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
