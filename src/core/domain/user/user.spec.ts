import { Email } from './value-objects/Email';
import { User } from './entities/User';
import { Role } from './entities/Role';
import { InvalidEmailException } from './exceptions/InvalidEmailException';

describe('User Domain', () => {
  describe('Email Value Object', () => {
    it('should create a valid email and normalize to lowercase', () => {
      const email = Email.create('User.Name@Example.COM');
      expect(email.value).toBe('user.name@example.com');
      expect(email.toString()).toBe('user.name@example.com');
    });

    it('should throw InvalidEmailException for invalid email patterns', () => {
      expect(() => Email.create('not-an-email')).toThrow(InvalidEmailException);
      expect(() => Email.create('@missing-local.com')).toThrow(InvalidEmailException);
      expect(() => Email.create('missing-domain@')).toThrow(InvalidEmailException);
      expect(() => Email.create('')).toThrow(InvalidEmailException);
    });

    it('should correctly evaluate value equality', () => {
      const email1 = Email.create('test@domain.com');
      const email2 = Email.create('TEST@domain.com');
      const email3 = Email.create('other@domain.com');

      expect(email1.equals(email2)).toBe(true);
      expect(email1.equals(email3)).toBe(false);
    });
  });

  describe('User Entity', () => {
    it('should create customer user with default role', () => {
      const email = Email.create('customer@test.com');
      const user = User.create('u-1', email, 'hashed-password', 'John Doe');

      expect(user.id).toBe('u-1');
      expect(user.email.value).toBe('customer@test.com');
      expect(user.name).toBe('John Doe');
      expect(user.role).toBe(Role.CUSTOMER);
      expect(user.isCustomer()).toBe(true);
      expect(user.isAdmin()).toBe(false);
    });

    it('should create admin user properly', () => {
      const email = Email.create('admin@test.com');
      const user = User.create('u-2', email, 'hashed-password', 'Admin User', Role.ADMIN);

      expect(user.role).toBe(Role.ADMIN);
      expect(user.isAdmin()).toBe(true);
      expect(user.isCustomer()).toBe(false);
    });

    it('should update name and phone number', () => {
      const user = User.create('u-1', Email.create('cust@test.com'), 'hash', 'Original Name');
      user.changeName('Updated Name');
      user.changePhone('08123456789');

      expect(user.name).toBe('Updated Name');
      expect(user.phone).toBe('08123456789');
    });

    it('should throw error when setting empty name or password', () => {
      const user = User.create('u-1', Email.create('cust@test.com'), 'hash', 'Name');
      expect(() => user.changeName('')).toThrow('Name cannot be empty');
      expect(() => user.changePassword('')).toThrow('Password hash cannot be empty');
    });
  });
});
