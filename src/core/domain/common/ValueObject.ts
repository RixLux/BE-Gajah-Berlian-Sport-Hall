/**
 * Base abstract class for Value Objects.
 * Value Objects have no conceptual identity. They are defined solely by their attributes and are immutable.
 */
export abstract class ValueObject<T> {
  protected readonly props: T;

  constructor(props: T) {
    this.props = Object.freeze(props);
  }

  public equals(other?: ValueObject<T> | null): boolean {
    if (other === null || other === undefined) {
      return false;
    }
    if (other.constructor.name !== this.constructor.name) {
      return false;
    }
    return JSON.stringify(this.props) === JSON.stringify(other.props);
  }
}
