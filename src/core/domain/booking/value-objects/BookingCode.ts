import { ValueObject } from '../../common/ValueObject';

interface BookingCodeProps {
  value: string;
}

export class BookingCode extends ValueObject<BookingCodeProps> {
  private static readonly FORMAT_REGEX = /^GB-\d{8}-[A-Z0-9]{4}$/;

  private constructor(props: BookingCodeProps) {
    super(props);
  }

  public static create(code: string): BookingCode {
    if (!code || !BookingCode.FORMAT_REGEX.test(code)) {
      throw new Error(`Invalid booking code format: "${code}". Expected "GB-YYYYMMDD-XXXX"`);
    }
    return new BookingCode({ value: code });
  }

  public static generate(date: Date = new Date()): BookingCode {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    const datePart = `${year}${month}${day}`;

    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let randomPart = '';
    for (let i = 0; i < 4; i++) {
      randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    return new BookingCode({ value: `GB-${datePart}-${randomPart}` });
  }

  get value(): string {
    return this.props.value;
  }

  public toString(): string {
    return this.props.value;
  }
}
