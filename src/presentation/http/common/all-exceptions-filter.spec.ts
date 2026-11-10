import { AllExceptionsFilter } from './AllExceptionsFilter';
import { DomainException } from '../../../core/domain/common/DomainException';
import { HttpException, HttpStatus, ArgumentsHost } from '@nestjs/common';

describe('AllExceptionsFilter', () => {
  let filter: AllExceptionsFilter;
  let mockJson: jest.Mock;
  let mockStatus: jest.Mock;
  let mockHost: ArgumentsHost;

  beforeEach(() => {
    filter = new AllExceptionsFilter();
    mockJson = jest.fn();
    mockStatus = jest.fn().mockReturnValue({ json: mockJson });

    const mockResponse = {
      status: mockStatus,
    };
    const mockRequest = {
      url: '/api/v1/test',
      method: 'POST',
    };

    mockHost = {
      switchToHttp: jest.fn().mockReturnValue({
        getResponse: () => mockResponse,
        getRequest: () => mockRequest,
      }),
    } as unknown as ArgumentsHost;
  });

  it('should map SLOT_UNAVAILABLE DomainException to 409 Conflict', () => {
    const error = new DomainException('Slot is occupied', 'SLOT_UNAVAILABLE');
    filter.catch(error, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: HttpStatus.CONFLICT,
        code: 'SLOT_UNAVAILABLE',
        message: 'Slot is occupied',
      }),
    );
  });

  it('should map INVALID_CREDENTIALS DomainException to 401 Unauthorized', () => {
    const error = new DomainException('Invalid credentials', 'INVALID_CREDENTIALS');
    filter.catch(error, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.UNAUTHORIZED,
        code: 'INVALID_CREDENTIALS',
      }),
    );
  });

  it('should map BOOKING_NOT_FOUND DomainException to 404 Not Found', () => {
    const error = new DomainException('Booking not found', 'BOOKING_NOT_FOUND');
    filter.catch(error, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.NOT_FOUND,
        code: 'BOOKING_NOT_FOUND',
      }),
    );
  });

  it('should handle standard HttpException properly', () => {
    const error = new HttpException('Bad input data', HttpStatus.BAD_REQUEST);
    filter.catch(error, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Bad input data',
      }),
    );
  });
});
