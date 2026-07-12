// Minimal ambient types for `bun:test` so that `bunx tsc --noEmit` resolves the
// test runner without adding @types/bun to the manifest. `bun test` supplies the
// real implementation at runtime; this only satisfies the type checker.

declare module "bun:test" {
  interface Matchers {
    toBe(value: unknown): void;
    toEqual(value: unknown): void;
    toStrictEqual(value: unknown): void;
    toBeNull(): void;
    toBeUndefined(): void;
    toBeTruthy(): void;
    toBeFalsy(): void;
    toHaveLength(length: number): void;
    toContain(item: unknown): void;
    toBeGreaterThan(n: number): void;
    toBeLessThan(n: number): void;
    toThrow(): void;
    [matcher: string]: (...args: unknown[]) => void;
  }

  export function describe(name: string, fn: () => void): void;
  export function it(name: string, fn: () => void | Promise<void>): void;
  export function test(name: string, fn: () => void | Promise<void>): void;
  export function expect<T>(value: T): Matchers;
  export function beforeEach(fn: () => void): void;
  export function afterEach(fn: () => void): void;
  export function beforeAll(fn: () => void): void;
  export function afterAll(fn: () => void): void;
}
