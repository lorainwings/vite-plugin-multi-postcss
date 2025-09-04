import type { CacheItem, ModuleContext } from '../src/types'
import { beforeEach, describe, expect, it } from 'vitest'
import { CacheManager, LRUCache, ModuleContextCache } from '../src/utils/cache'

describe('cache Utilities', () => {
  describe('cacheManager', () => {
    let cacheManager: CacheManager

    beforeEach(() => {
      cacheManager = new CacheManager(10, 1000) // maxSize: 10, ttl: 1000ms
    })

    it('should set and get cache items', () => {
      const item: Omit<CacheItem, 'timestamp' | 'hash'> = {
        code: 'test code',
        map: { mappings: 'test' },
        config: { plugins: [], name: 'test' },
        fromCache: false
      }

      cacheManager.set('key1', item)
      const retrieved = cacheManager.get('key1')

      expect(retrieved).toBeTruthy()
      expect(retrieved?.code).toBe('test code')
      expect(retrieved?.fromCache).toBe(false) // New items should not be from cache
    })

    it('should return null for non-existent keys', () => {
      expect(cacheManager.get('non-existent')).toBe(null)
    })

    it('should delete cache items', () => {
      const item: Omit<CacheItem, 'timestamp' | 'hash'> = {
        code: 'test code',
        config: { plugins: [], name: 'test' },
        fromCache: false
      }

      cacheManager.set('key1', item)
      expect(cacheManager.has('key1')).toBe(true)

      cacheManager.delete('key1')
      expect(cacheManager.has('key1')).toBe(false)
    })

    it('should clear all cache items', () => {
      const item: Omit<CacheItem, 'timestamp' | 'hash'> = {
        code: 'test code',
        config: { plugins: [], name: 'test' },
        fromCache: false
      }

      cacheManager.set('key1', item)
      cacheManager.set('key2', item)
      expect(cacheManager.size()).toBe(2)

      cacheManager.clear()
      expect(cacheManager.size()).toBe(0)
    })

    it('should respect TTL', async () => {
      const item: Omit<CacheItem, 'timestamp' | 'hash'> = {
        code: 'test code',
        config: { plugins: [], name: 'test' },
        fromCache: false
      }

      cacheManager.set('key1', item)
      expect(cacheManager.get('key1')).toBeTruthy()

      // Wait for TTL to expire
      await new Promise(resolve => setTimeout(resolve, 1100))
      expect(cacheManager.get('key1')).toBe(null)
    })

    it('should evict oldest items when max size is reached', () => {
      const item: Omit<CacheItem, 'timestamp' | 'hash'> = {
        code: 'test code',
        config: { plugins: [], name: 'test' },
        fromCache: false
      }

      // Fill cache to max size
      for (let i = 0; i < 10; i++) {
        cacheManager.set(`key${i}`, item)
      }

      expect(cacheManager.size()).toBe(10)

      // Add one more item
      cacheManager.set('key10', item)
      expect(cacheManager.size()).toBe(10)

      // The oldest item should be evicted
      expect(cacheManager.get('key0')).toBe(null)
      expect(cacheManager.get('key10')).toBeTruthy()
    })

    it('should get cache stats', () => {
      const item: Omit<CacheItem, 'timestamp' | 'hash'> = {
        code: 'test code',
        config: { plugins: [], name: 'test' }
      }

      cacheManager.set('key1', item)
      const stats = cacheManager.getStats()

      expect(stats.size).toBe(1)
      expect(stats.maxSize).toBe(10)
      expect(stats.ttl).toBe(1000)
      expect(stats.keys).toContain('key1')
    })

    it('should cleanup expired items', async () => {
      const item: Omit<CacheItem, 'timestamp' | 'hash'> = {
        code: 'test code',
        config: { plugins: [], name: 'test' }
      }

      cacheManager.set('key1', item)
      cacheManager.set('key2', item)

      // Wait for TTL to expire
      await new Promise(resolve => setTimeout(resolve, 1100))

      const cleanedCount = cacheManager.cleanup()
      expect(cleanedCount).toBe(2)
      expect(cacheManager.size()).toBe(0)
    })
  })

  describe('moduleContextCache', () => {
    let contextCache: ModuleContextCache

    beforeEach(() => {
      contextCache = new ModuleContextCache()
    })

    it('should set and get module context', () => {
      const context: ModuleContext = {
        id: 'test-id',
        importer: 'test-importer',
        type: 'shared',
        pageId: 'test-page',
        timestamp: Date.now()
      }

      contextCache.set('test-id', context)
      const retrieved = contextCache.get('test-id')

      expect(retrieved).toEqual(context)
    })

    it('should return null for non-existent contexts', () => {
      expect(contextCache.get('non-existent')).toBe(null)
    })

    it('should delete module contexts', () => {
      const context: ModuleContext = {
        id: 'test-id',
        type: 'shared',
        timestamp: Date.now()
      }

      contextCache.set('test-id', context)
      expect(contextCache.has('test-id')).toBe(true)

      contextCache.delete('test-id')
      expect(contextCache.has('test-id')).toBe(false)
    })

    it('should clear all contexts', () => {
      const context: ModuleContext = {
        id: 'test-id',
        type: 'shared',
        timestamp: Date.now()
      }

      contextCache.set('test-id', context)
      contextCache.set('test-id-2', context)
      expect(contextCache.getAll().size).toBe(2)

      contextCache.clear()
      expect(contextCache.getAll().size).toBe(0)
    })

    it('should filter contexts by type', () => {
      const sharedContext: ModuleContext = {
        id: 'shared-id',
        type: 'shared',
        timestamp: Date.now()
      }

      const pageContext: ModuleContext = {
        id: 'page-id',
        type: 'page',
        timestamp: Date.now()
      }

      contextCache.set('shared-id', sharedContext)
      contextCache.set('page-id', pageContext)

      const sharedContexts = contextCache.filterByType('shared')
      const pageContexts = contextCache.filterByType('page')

      expect(sharedContexts).toHaveLength(1)
      expect(sharedContexts[0].id).toBe('shared-id')
      expect(pageContexts).toHaveLength(1)
      expect(pageContexts[0].id).toBe('page-id')
    })

    it('should filter contexts by page ID', () => {
      const context1: ModuleContext = {
        id: 'id1',
        type: 'shared',
        pageId: 'page1',
        timestamp: Date.now()
      }

      const context2: ModuleContext = {
        id: 'id2',
        type: 'shared',
        pageId: 'page2',
        timestamp: Date.now()
      }

      contextCache.set('id1', context1)
      contextCache.set('id2', context2)

      const page1Contexts = contextCache.filterByPageId('page1')
      const page2Contexts = contextCache.filterByPageId('page2')

      expect(page1Contexts).toHaveLength(1)
      expect(page1Contexts[0].id).toBe('id1')
      expect(page2Contexts).toHaveLength(1)
      expect(page2Contexts[0].id).toBe('id2')
    })
  })

  describe('lRUCache', () => {
    let lruCache: LRUCache<string, string>

    beforeEach(() => {
      lruCache = new LRUCache(3)
    })

    it('should set and get items', () => {
      lruCache.set('key1', 'value1')
      expect(lruCache.get('key1')).toBe('value1')
    })

    it('should return undefined for non-existent keys', () => {
      expect(lruCache.get('non-existent')).toBe(undefined)
    })

    it('should evict least recently used items', () => {
      lruCache.set('key1', 'value1')
      lruCache.set('key2', 'value2')
      lruCache.set('key3', 'value3')

      // Access key1 to make it recently used
      lruCache.get('key1')

      // Add new item, should evict key2 (least recently used)
      lruCache.set('key4', 'value4')

      expect(lruCache.get('key1')).toBe('value1')
      expect(lruCache.get('key2')).toBe(undefined)
      expect(lruCache.get('key3')).toBe('value3')
      expect(lruCache.get('key4')).toBe('value4')
    })

    it('should update existing items', () => {
      lruCache.set('key1', 'value1')
      lruCache.set('key1', 'value1-updated')

      expect(lruCache.get('key1')).toBe('value1-updated')
    })

    it('should delete items', () => {
      lruCache.set('key1', 'value1')
      expect(lruCache.has('key1')).toBe(true)

      lruCache.delete('key1')
      expect(lruCache.has('key1')).toBe(false)
    })

    it('should clear all items', () => {
      lruCache.set('key1', 'value1')
      lruCache.set('key2', 'value2')
      expect(lruCache.size()).toBe(2)

      lruCache.clear()
      expect(lruCache.size()).toBe(0)
    })
  })
})
