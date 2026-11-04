import { Entity } from '../../common/Entity';
import { Email } from '../value-objects/Email';
import { Role } from './Role';

export interface UserProps {
  email: Email;
  passwordHash: string;
  name: string;
  phone?: string | null;
  role: Role;
}

export class User extends Entity<UserProps> {
  private constructor(id: string, props: UserProps, createdAt?: Date, updatedAt?: Date) {
    super(id, props, createdAt, updatedAt);
  }

  public static create(
    id: string,
    email: Email,
    passwordHash: string,
    name: string,
    role: Role = Role.CUSTOMER,
    phone?: string | null,
    createdAt?: Date,
    updatedAt?: Date,
  ): User {
    if (!name || name.trim().length === 0) {
      throw new Error('User name cannot be empty');
    }
    return new User(
      id,
      {
        email,
        passwordHash,
        name: name.trim(),
        role,
        phone: phone ? phone.trim() : null,
      },
      createdAt,
      updatedAt,
    );
  }

  get email(): Email {
    return this._props.email;
  }

  get passwordHash(): string {
    return this._props.passwordHash;
  }

  get name(): string {
    return this._props.name;
  }

  get phone(): string | null | undefined {
    return this._props.phone;
  }

  get role(): Role {
    return this._props.role;
  }

  public isAdmin(): boolean {
    return this._props.role === Role.ADMIN;
  }

  public isCustomer(): boolean {
    return this._props.role === Role.CUSTOMER;
  }

  public isStaff(): boolean {
    return this._props.role === Role.STAFF;
  }

  public changeName(newName: string): void {
    if (!newName || newName.trim().length === 0) {
      throw new Error('Name cannot be empty');
    }
    this._props.name = newName.trim();
    this._updatedAt = new Date();
  }

  public changePhone(newPhone?: string | null): void {
    this._props.phone = newPhone ? newPhone.trim() : null;
    this._updatedAt = new Date();
  }

  public changePassword(newPasswordHash: string): void {
    if (!newPasswordHash) {
      throw new Error('Password hash cannot be empty');
    }
    this._props.passwordHash = newPasswordHash;
    this._updatedAt = new Date();
  }
}
