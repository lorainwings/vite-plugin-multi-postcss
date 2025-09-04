import { describe, expect, it, vi } from 'vitest'
import {
  array,
  compose,
  curry,
  debounce,
  memoize,
  object,
  pipe,
  safe,
  string,
  throttle,
  unless,
  when
} from '../src/utils/functional'

describe('functional Utilities', () => {
  describe('pipe', () => {
    it('should pipe functions from left to right', () => {
      const addOne = (x: number) => x + 1
      const multiplyByTwo = (x: number) => x * 2
      const subtractThree = (x: number) => x - 3

      const pipeline = pipe(addOne, multiplyByTwo, subtractThree)

      expect(pipeline(5)).toBe(9) // ((5 + 1) * 2) - 3 = 9
    })
  })

  describe('compose', () => {
    it('should compose functions from right to left', () => {
      const addOne = (x: number) => x + 1
      const multiplyByTwo = (x: number) => x * 2
      const subtractThree = (x: number) => x - 3

      const composed = compose(addOne, multiplyByTwo, subtractThree)

      expect(composed(5)).toBe(5) // (5 - 3) * 2 + 1 = 5
    })
  })

  describe('curry', () => {
    it('should curry functions', () => {
      const add = (a: number, b: number) => a + b
      const curriedAdd = curry(add)

      const add2 = curriedAdd(2)
      expect(add2(3)).toBe(5)
      expect(curriedAdd(2, 3)).toBe(5)
    })
  })

  describe('memoize', () => {
    it('should memoize function results', () => {
      const expensiveFunction = vi.fn((x: number) => x * x)
      const memoized = memoize(expensiveFunction)

      expect(memoized(5)).toBe(25)
      expect(memoized(5)).toBe(25)
      expect(expensiveFunction).toHaveBeenCalledTimes(1)
    })

    it('should use custom key generator', () => {
      const fn = vi.fn((a: number, b: number) => a + b)
      const memoized = memoize(fn, (a, b) => `${a}-${b}`)

      expect(memoized(1, 2)).toBe(3)
      expect(memoized(1, 2)).toBe(3)
      expect(fn).toHaveBeenCalledTimes(1)
    })
  })

  describe('debounce', () => {
    it('should debounce function calls', async () => {
      const fn = vi.fn()
      const debounced = debounce(fn, 100)

      debounced()
      debounced()
      debounced()

      expect(fn).not.toHaveBeenCalled()

      await new Promise((resolve) => setTimeout(resolve, 150))

      expect(fn).toHaveBeenCalledTimes(1)
    })
  })

  describe('throttle', () => {
    it('should throttle function calls', async () => {
      const fn = vi.fn()
      const throttled = throttle(fn, 100)

      throttled()
      throttled()
      throttled()

      expect(fn).toHaveBeenCalledTimes(1)

      await new Promise((resolve) => setTimeout(resolve, 150))

      throttled()
      expect(fn).toHaveBeenCalledTimes(2)
    })
  })

  describe('when', () => {
    it('should apply function when condition is true', () => {
      const isEven = (x: number) => x % 2 === 0
      const double = (x: number) => x * 2

      const processEven = when(isEven, double)

      expect(processEven(4)).toBe(8)
      expect(processEven(3)).toBe(3)
    })
  })

  describe('unless', () => {
    it('should apply function when condition is false', () => {
      const isOdd = (x: number) => x % 2 !== 0
      const double = (x: number) => x * 2

      const processEven = unless(isOdd, double)

      expect(processEven(4)).toBe(8)
      expect(processEven(3)).toBe(3)
    })
  })

  describe('safe', () => {
    it('should return fallback on error', () => {
      const throwError = () => {
        throw new Error('Test error')
      }
      const safeFunction = safe(throwError, 'fallback')

      expect(safeFunction('test')).toBe('fallback')
    })

    it('should return result when no error', () => {
      const success = (x: string) => x.toUpperCase()
      const safeFunction = safe(success, 'fallback')

      expect(safeFunction('test')).toBe('TEST')
    })
  })

  describe('array utilities', () => {
    it('should remove duplicates', () => {
      expect(array.unique([1, 2, 2, 3, 3, 3])).toEqual([1, 2, 3])
    })

    it('should flatten arrays', () => {
      expect(array.flatten([[1, 2], [3, 4], [5]])).toEqual([1, 2, 3, 4, 5])
    })

    it('should group by key', () => {
      const items = [
        { type: 'a', value: 1 },
        { type: 'b', value: 2 },
        { type: 'a', value: 3 }
      ]

      const grouped = array.groupBy(items, (item) => item.type)

      expect(grouped).toEqual({
        a: [
          { type: 'a', value: 1 },
          { type: 'a', value: 3 }
        ],
        b: [{ type: 'b', value: 2 }]
      })
    })

    it('should partition arrays', () => {
      const numbers = [1, 2, 3, 4, 5, 6]
      const [even, odd] = array.partition(numbers, (n) => n % 2 === 0)

      expect(even).toEqual([2, 4, 6])
      expect(odd).toEqual([1, 3, 5])
    })
  })

  describe('object utilities', () => {
    it('should deep merge objects', () => {
      const target = { a: 1, b: { c: 2, d: 3 } }
      const source = { b: { c: 4 }, e: 5 }

      const merged = object.deepMerge(target, source as any)

      expect(merged).toEqual({
        a: 1,
        b: { c: 4, d: 3 },
        e: 5
      })
    })

    it('should pick properties', () => {
      const obj = { a: 1, b: 2, c: 3 }
      const picked = object.pick(obj, ['a', 'c'])

      expect(picked).toEqual({ a: 1, c: 3 })
    })

    it('should omit properties', () => {
      const obj = { a: 1, b: 2, c: 3 }
      const omitted = object.omit(obj, ['b'])

      expect(omitted).toEqual({ a: 1, c: 3 })
    })
  })

  describe('string utilities', () => {
    it('should convert to camelCase', () => {
      expect(string.camelCase('hello-world')).toBe('helloWorld')
      expect(string.camelCase('hello-world-test')).toBe('helloWorldTest')
    })

    it('should convert to kebab-case', () => {
      expect(string.kebabCase('helloWorld')).toBe('hello-world')
      expect(string.kebabCase('helloWorldTest')).toBe('hello-world-test')
    })

    it('should capitalize strings', () => {
      expect(string.capitalize('hello')).toBe('Hello')
      expect(string.capitalize('world')).toBe('World')
    })
  })
})
