import { test, expect, assert } from 'vitest'

// Adapter for running tests written for Ava using Vitest.
// NOTE: this only supports the subset of Ava functions used in these tests.
const t = {
  is: (input: unknown, expected: unknown) =>
    expect(input).toBe(expected),
  deepEqual: (input: unknown, expected: unknown) =>
    expect(input).toStrictEqual(expected),
  true: (input: unknown) =>
    expect(input).toBe(true),
  false: (input: unknown) =>
    expect(input).toBe(false),
  truthy: (input: unknown) =>
    expect(Boolean(input)).toBe(true),
  falsy: (input: unknown) =>
    expect(Boolean(input)).toBe(false),
  // Like Ava, fails if fn doesn't throw, and returns the error.
  throws: (fn: () => unknown, expected: { message?: string } = {}): Error => {
    try {
      fn()
    }
    catch (e) {
      if (expected.message) {
        expect((e as Error).message).toBe(expected.message)
      }
      return e as Error
    }
    assert.fail('Expected function to throw')
  },
  throwsAsync: async (fn: () => Promise<unknown>, expected: { message?: string } = {}): Promise<Error> => {
    try {
      await fn()
    }
    catch (e) {
      if (expected.message) {
        expect((e as Error).message).toBe(expected.message)
      }
      return e as Error
    }
    assert.fail('Expected function to reject')
  },
}

export type AvaAssertions = typeof t
type TestFn = (t: AvaAssertions) => unknown

// Returns fn's result so that vitest waits for async tests.
const AvaVitest = (name: string, fn: TestFn) =>
  test(name, () => fn(t) as void | Promise<void>)

// Tests within a file already run in order; files are run one at a time
// (fileParallelism: false in vite.config.ts), as with `ava --serial`.
AvaVitest.serial = AvaVitest

export default AvaVitest
