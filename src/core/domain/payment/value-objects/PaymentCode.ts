import { ValueObject } from '../../common/ValueObject';

interface PaymentCodeProps {
  value: string;
}

export class PaymentCode extends ValueObject<PaymentCodeProps> {
  private static readonly FORMAT_REGEX = /^PAY-GB-\d{8}-[A-Z0-9]{4}$/;

  private constructor(props: PaymentCodeProps) {
    super(props);
  }

  public static create(code: string): PaymentCode {
    if (!code || !PaymentCode.FORMAT_REGEX.test(code)) {
      throw new Error(`Invalid payment code format: "${code}". Expected "PAY-GB-YYYYMMDD-XXXX"`);
    }
    return new PaymentCode({ value: code });
  }

  public static generate(date: Date = new Date()): PaymentCode {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    const datePart = `${year}${month}${day}`;

    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let randomPart = '';
    for (let i = 0; i < 4; i++) {
      randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    return new PaymentCode({ value: `PAY-GB-${datePart}-${randomPart}` });
  }

  get value(): string {
    return this.props.value;
  }

  public toString(): string {
    return this.props.value;
  }
}
