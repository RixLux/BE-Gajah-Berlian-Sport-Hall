export const LOCK_MANAGER = Symbol('LOCK_MANAGER');

export interface ILockManager {
  acquireLock(key: string, ttlMs: number): Promise<string | null>;
  releaseLock(key: string, lockToken: string): Promise<boolean>;
}
