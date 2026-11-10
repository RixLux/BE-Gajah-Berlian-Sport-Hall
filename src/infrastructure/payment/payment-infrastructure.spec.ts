import { MidtransPaymentGateway } from './midtrans/MidtransPaymentGateway';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

describe('Payment Infrastructure - MidtransPaymentGateway', () => {
  let gateway: MidtransPaymentGateway;
  const mockServerKey = 'SB-Mid-server-TEST-KEY';

  beforeEach(() => {
    const configService = {
      get: jest.fn((key: string, defaultValue: any) => {
        if (key === 'MIDTRANS_SERVER_KEY') return mockServerKey;
        if (key === 'MIDTRANS_CLIENT_KEY') return 'SB-Mid-client-TEST-KEY';
        if (key === 'MIDTRANS_IS_PRODUCTION') return 'false';
        return defaultValue;
      }),
    } as unknown as ConfigService;

    gateway = new MidtransPaymentGateway(configService);
  });

  it('should verify valid SHA-512 webhook signature', () => {
    const orderId = 'PAY-GB-20261104-A1B2';
    const statusCode = '200';
    const grossAmount = '82000.00';

    const rawPayload = `${orderId}${statusCode}${grossAmount}${mockServerKey}`;
    const expectedSignature = crypto.createHash('sha512').update(rawPayload).digest('hex');

    const isValid = gateway.verifyWebhookSignature(orderId, statusCode, grossAmount, expectedSignature);
    expect(isValid).toBe(true);

    const isInvalid = gateway.verifyWebhookSignature(orderId, statusCode, grossAmount, 'tampered-signature');
    expect(isInvalid).toBe(false);
  });

  it('should create mock snap transaction in sandbox mode', async () => {
    const result = await gateway.createSnapTransaction({
      orderId: 'PAY-GB-123',
      grossAmount: 82000,
      items: [
        { id: 'court-1', name: 'Court 1 (2 jam)', price: 40000, quantity: 2 },
        { id: 'fee', name: 'Service Fee', price: 2000, quantity: 1 },
      ],
      customer: {
        firstName: 'John',
        email: 'john@example.com',
      },
    });

    expect(result.token).toBeDefined();
    expect(result.redirectUrl).toContain('midtrans.com');
  });
});
