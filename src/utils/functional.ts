/**
 * 函数式编程工具函数
 */

/**
 * 管道函数 - 将多个函数组合成一个管道
 */
export function pipe<T>(...fns: Array<(arg: T) => T>) {
  return (value: T): T =>
    fns.reduce((acc, fn) => fn(acc), value)
}

/**
 * 组合函数 - 从右到左组合函数
 */
export function compose<T>(...fns: Array<(arg: T) => T>) {
  return (value: T): T =>
    fns.reduceRight((acc, fn) => fn(acc), value)
}

/**
 * 柯里化函数
 */
export function curry<T extends any[], R>(fn: (...args: T) => R): ((...args: T) => R) {
  const arity = fn.length

  return function curried(this: any, ...args: T): any {
    if (args.length >= arity) {
      return fn.apply(this, args)
    }
    return (...nextArgs: any[]) => curried.apply(this, [...args, ...nextArgs] as T)
  }
}

/**
 * 偏应用函数
 */
export function partial<T extends any[], R>(fn: (...args: T) => R, ...partialArgs: Partial<T>) {
  return (...remainingArgs: T): R => {
    const args = [...partialArgs, ...remainingArgs] as T
    return fn(...args)
  }
}

/**
 * 记忆化函数
 */
export function memoize<T extends any[], R>(fn: (...args: T) => R, keyGenerator?: (...args: T) => string): ((...args: T) => R) {
  const cache = new Map<string, R>()

  return (...args: T): R => {
    const key = keyGenerator ? keyGenerator(...args) : JSON.stringify(args)

    if (cache.has(key)) {
      return cache.get(key)!
    }

    const result = fn(...args)
    cache.set(key, result)
    return result
  }
}

/**
 * 防抖函数
 */
export function debounce<T extends any[]>(fn: (...args: T) => void, delay: number): ((...args: T) => void) {
  let timeoutId: ReturnType<typeof setTimeout>

  return (...args: T): void => {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(() => fn(...args), delay)
  }
}

/**
 * 节流函数
 */
export function throttle<T extends any[]>(fn: (...args: T) => void, delay: number): ((...args: T) => void) {
  let lastCall = 0

  return (...args: T): void => {
    const now = Date.now()
    if (now - lastCall >= delay) {
      lastCall = now
      fn(...args)
    }
  }
}

/**
 * 条件函数
 */
export function when<T>(condition: (value: T) => boolean, fn: (value: T) => T) {
  return (value: T): T => condition(value) ? fn(value) : value
}

/**
 * 除非条件函数
 */
export function unless<T>(condition: (value: T) => boolean, fn: (value: T) => T) {
  return (value: T): T => !condition(value) ? fn(value) : value
}

/**
 * 安全执行函数
 */
export function safe<T, R>(fn: (value: T) => R, fallback: R) {
  return (value: T): R => {
    try {
      return fn(value)
    }
    catch {
      return fallback
    }
  }
}

/**
 * 可选链函数
 */
export function optional<T, R>(fn: (value: T) => R) {
  return (value: T | null | undefined): R | null => {
    return value != null ? fn(value) : null
  }
}

/**
 * 数组操作函数
 */
export const array = {
  /** 去重 */
  unique: <T>(arr: T[]): T[] => [...new Set(arr)],

  /** 扁平化 */
  flatten: <T>(arr: T[][]): T[] => arr.flat(),

  /** 分组 */
  groupBy: <T, K extends string | number>(
    arr: T[],
    keyFn: (item: T) => K,
  ): Record<K, T[]> => {
    return arr.reduce((groups, item) => {
      const key = keyFn(item)
      groups[key] = groups[key] || []
      groups[key].push(item)
      return groups
    }, {} as Record<K, T[]>)
  },

  /** 分区 */
  partition: <T>(
    arr: T[],
    predicate: (item: T) => boolean,
  ): [T[], T[]] => {
    return arr.reduce(
      ([pass, fail], item) =>
        predicate(item) ? [[...pass, item], fail] : [pass, [...fail, item]],
      [[], []] as [T[], T[]],
    )
  },
}

/**
 * 对象操作函数
 */
export const object = {
  /** 深度合并 */
  deepMerge: <T extends Record<string, any>>(target: T, source: Partial<T>): T => {
    const result = { ...target }

    for (const key in source) {
      if (Object.prototype.hasOwnProperty.call(source, key)) {
        const sourceValue = source[key]
        const targetValue = result[key]

        if (
          typeof sourceValue === 'object'
          && sourceValue !== null
          && !Array.isArray(sourceValue)
          && typeof targetValue === 'object'
          && targetValue !== null
          && !Array.isArray(targetValue)
        ) {
          result[key] = object.deepMerge(targetValue, sourceValue)
        }
        else {
          result[key] = sourceValue as T[Extract<keyof T, string>]
        }
      }
    }

    return result
  },

  /** 选择属性 */
  pick: <T extends Record<string, any>, K extends keyof T>(
    obj: T,
    keys: K[],
  ): Pick<T, K> => {
    return keys.reduce((result, key) => {
      if (key in obj) {
        result[key] = obj[key]
      }
      return result
    }, {} as Pick<T, K>)
  },

  /** 排除属性 */
  omit: <T extends Record<string, any>, K extends keyof T>(
    obj: T,
    keys: K[],
  ): Omit<T, K> => {
    const result = { ...obj }
    keys.forEach(key => delete result[key])
    return result
  },
}

/**
 * 字符串操作函数
 */
export const string = {
  /** 驼峰转换 */
  camelCase: (str: string): string => {
    return str.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())
  },

  /** 短横线转换 */
  kebabCase: (str: string): string => {
    return str.replace(/([A-Z])/g, '-$1').toLowerCase()
  },

  /** 首字母大写 */
  capitalize: (str: string): string => {
    return str.charAt(0).toUpperCase() + str.slice(1)
  },
}
