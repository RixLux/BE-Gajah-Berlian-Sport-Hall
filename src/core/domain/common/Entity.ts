/**
 * Base abstract class for Domain Entities.
 * Entities are distinguished by their identity (ID) rather than their attributes.
 */
export abstract class Entity<T> {
  protected readonly _id: string;
  protected readonly _props: T;
  protected readonly _createdAt: Date;
  protected _updatedAt: Date;

  constructor(id: string, props: T, createdAt?: Date, updatedAt?: Date) {
    this._id = id;
    this._props = props;
    this._createdAt = createdAt ?? new Date();
    this._updatedAt = updatedAt ?? new Date();
  }

  get id(): string {
    return this._id;
  }

  get createdAt(): Date {
    return this._createdAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  public equals(other?: Entity<T> | null): boolean {
    if (other === null || other === undefined) {
      return false;
    }
    if (this === other) {
      return true;
    }
    if (!(other instanceof Entity)) {
      return false;
    }
    return this._id === other._id;
  }
}
