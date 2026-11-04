/**
 * Base abstract class for Domain Exceptions.
 * Thrown when an enterprise business rule or invariant is violated.
 */
export abstract class DomainException extends Error {
  public readonly code: string;

  constructor(message: string, code = 'DOMAIN_RULE_VIOLATION') {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
