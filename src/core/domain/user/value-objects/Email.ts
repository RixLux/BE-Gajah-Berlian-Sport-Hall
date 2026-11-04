import { ValueObject } from '../../common/ValueObject';
import { InvalidEmailException } from '../exceptions/InvalidEmailException';

interface EmailProps {
  value: string;
}

export class Email extends ValueObject<EmailProps> {
  private static readonly EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  private constructor(props: EmailProps) {
    super(props);
  }

  public static create(email: string): Email {
    if (!email || typeof email !== 'string') {
      throw new InvalidEmailException(email);
    }

    const trimmed = email.trim().toLowerCase();
    if (!Email.EMAIL_REGEX.test(trimmed)) {
      throw new InvalidEmailException(email);
    }

    return new Email({ value: trimmed });
  }

  get value(): string {
    return this.props.value;
  }

  public toString(): string {
    return this.props.value;
  }
}
