import { DomainException } from '../../common/DomainException';

export class InvalidEmailException extends DomainException {
  constructor(email: string) {
    super(`Invalid email format: "${email}"`, 'INVALID_EMAIL');
  }
}
