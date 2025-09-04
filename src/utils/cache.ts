import type { CacheItem, ModuleContext } from '../types'
import { generateFileHash } from './path'

/**
 * 缓存管理工具
 */

/**
 * 缓存管理器
 */
export class CacheManager {
  private cache = new Map<string, CacheItem>()
  private maxSize: number
  private ttl: number // Time to live in milliseconds

  constructor(maxSize: number = 1000, ttl: number = 5 * 60 * 1000) {
    this.maxSize = maxSize
    this.ttl = ttl
  }

  /**
   * 获取缓存项
   */
  get(key: string): CacheItem | null {
    const item = this.cache.get(key)

    if (!item) {
      return null
    }

    // 检查是否过期
    if (Date.now() - item.timestamp > this.ttl) {
      this.cache.delete(key)
      return null
    }

    return item
  }

  /**
   * 设置缓存项
   */
  set(key: string, item: Omit<CacheItem, 'timestamp' | 'hash'>): void {
    // 如果键已存在，先删除
    if (this.cache.has(key)) {
      this.cache.delete(key)
    }

    // 检查缓存大小
    if (this.cache.size >= this.maxSize) {
      this.evictOldest()
    }

    const cacheItem: CacheItem = {
      ...item,
      timestamp: Date.now(),
      hash: generateFileHash(item.code),
    }

    this.cache.set(key, cacheItem)
  }

  /**
   * 删除缓存项
   */
  delete(key: string): boolean {
    return this.cache.delete(key)
  }

  /**
   * 清空缓存
   */
  clear(): void {
    this.cache.clear()
  }

  /**
   * 检查缓存是否存在
   */
  has(key: string): boolean {
    const item = this.get(key)
    return item !== null
  }

  /**
   * 获取缓存大小
   */
  size(): number {
    return this.cache.size
  }

  /**
   * 获取缓存统计信息
   */
  getStats(): {
    size: number
    maxSize: number
    ttl: number
    keys: string[]
  } {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      ttl: this.ttl,
      keys: Array.from(this.cache.keys()),
    }
  }

  /**
   * 驱逐最旧的缓存项
   */
  private evictOldest(): void {
    let oldestKey: string | undefined
    let oldestTime = Date.now()

    for (const [key, item] of this.cache.entries()) {
      if (item.timestamp < oldestTime) {
        oldestTime = item.timestamp
        oldestKey = key
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey)
    }
    else {
      // 如果没有找到最旧的项，删除第一个项
      const firstKey = this.cache.keys().next().value
      if (firstKey) {
        this.cache.delete(firstKey)
      }
    }
  }

  /**
   * 清理过期项
   */
  cleanup(): number {
    const now = Date.now()
    let cleanedCount = 0

    for (const [key, item] of this.cache.entries()) {
      if (now - item.timestamp > this.ttl) {
        this.cache.delete(key)
        cleanedCount++
      }
    }

    return cleanedCount
  }
}

/**
 * 模块上下文缓存
 */
export class ModuleContextCache {
  private contextMap = new Map<string, ModuleContext>()

  /**
   * 设置模块上下文
   */
  set(id: string, context: ModuleContext): void {
    this.contextMap.set(id, context)
  }

  /**
   * 获取模块上下文
   */
  get(id: string): ModuleContext | null {
    return this.contextMap.get(id) || null
  }

  /**
   * 删除模块上下文
   */
  delete(id: string): boolean {
    return this.contextMap.delete(id)
  }

  /**
   * 清空模块上下文
   */
  clear(): void {
    this.contextMap.clear()
  }

  /**
   * 检查模块上下文是否存在
   */
  has(id: string): boolean {
    return this.contextMap.has(id)
  }

  /**
   * 获取所有模块上下文
   */
  getAll(): Map<string, ModuleContext> {
    return new Map(this.contextMap)
  }

  /**
   * 根据类型过滤模块上下文
   */
  filterByType(type: ModuleContext['type']): ModuleContext[] {
    return Array.from(this.contextMap.values()).filter(ctx => ctx.type === type)
  }

  /**
   * 根据页面ID过滤模块上下文
   */
  filterByPageId(pageId: string): ModuleContext[] {
    return Array.from(this.contextMap.values()).filter(ctx => ctx.pageId === pageId)
  }
}

/**
 * 创建缓存键
 */
export function createCacheKey(filePath: string, configName: string, contentHash: string): string {
  return `${filePath}:${configName}:${contentHash}`
}

/**
 * 缓存装饰器
 */
export function withCache<T extends any[], R>(fn: (...args: T) => R, keyGenerator: (...args: T) => string, cache: CacheManager) {
  return (...args: T): R => {
    const key = keyGenerator(...args)
    const cached = cache.get(key)

    if (cached) {
      return cached as R
    }

    const result = fn(...args)
    cache.set(key, {
      code: String(result),
      config: {} as any,
      fromCache: false,
    })
    return result
  }
}

/**
 * 内存缓存装饰器
 */
export function withMemoryCache<T extends any[], R>(fn: (...args: T) => R, keyGenerator: (...args: T) => string) {
  const cache = new Map<string, R>()

  return (...args: T): R => {
    const key = keyGenerator(...args)

    if (cache.has(key)) {
      return cache.get(key)!
    }

    const result = fn(...args)
    cache.set(key, result)
    return result
  }
}

/**
 * LRU缓存实现
 */
export class LRUCache<K, V> {
  private cache = new Map<K, V>()
  private maxSize: number

  constructor(maxSize: number = 100) {
    this.maxSize = maxSize
  }

  get(key: K): V | undefined {
    const value = this.cache.get(key)

    if (value !== undefined) {
      // 移动到末尾（最近使用）
      this.cache.delete(key)
      this.cache.set(key, value)
    }

    return value
  }

  set(key: K, value: V): void {
    if (this.cache.has(key)) {
      this.cache.delete(key)
    }
    else if (this.cache.size >= this.maxSize) {
      // 删除最旧的项（第一个）
      const firstKey = this.cache.keys().next().value
      if (firstKey !== undefined) {
        this.cache.delete(firstKey)
      }
    }

    this.cache.set(key, value)
  }

  has(key: K): boolean {
    return this.cache.has(key)
  }

  delete(key: K): boolean {
    return this.cache.delete(key)
  }

  clear(): void {
    this.cache.clear()
  }

  size(): number {
    return this.cache.size
  }
}
