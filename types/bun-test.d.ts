// Minimal ambient types for `bun:test` so that `bunx tsc --noEmit` resolves the
// test runner without adding @types/bun to the manifest. `bun test` supplies the
// real implementation at runtime; this only satisfies the type checker.

declare module "bun:test" {
  interface Matchers {
    not: Matchers;
    toBe(value: unknown): Matchers;
    toEqual(value: unknown): Matchers;
    toStrictEqual(value: unknown): Matchers;
    toBeNull(): Matchers;
    toBeUndefined(): Matchers;
    toBeTruthy(): Matchers;
    toBeFalsy(): Matchers;
    toHaveLength(length: number): Matchers;
    toContain(item: unknown): Matchers;
    toBeGreaterThan(n: number): Matchers;
    toBeLessThan(n: number): Matchers;
    toThrow(): Matchers;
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
