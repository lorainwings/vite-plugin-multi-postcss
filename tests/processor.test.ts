import type { PostCSSConfig } from '../src/types'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createProcessor,
  PostCSSProcessor,
  processBatch,
  processCode,
  safeProcessCode
} from '../src/core/processor'
import { CacheManager } from '../src/utils/cache'

// Mock postcss
const mockProcess = vi.fn().mockResolvedValue({
  css: '.processed { color: red; }',
  map: { mappings: 'test' }
})

vi.mock('postcss', () => ({
  default: vi.fn().mockImplementation((plugins) => ({
    process: mockProcess
  }))
}))

vi.mock('postcss-scss', () => ({
  default: 'postcss-scss-parser'
}))

describe('postCSS Processor', () => {
  let processor: PostCSSProcessor
  let mockConfig: PostCSSConfig

  beforeEach(() => {
    processor = new PostCSSProcessor({ verbose: true })
    mockConfig = {
      plugins: [
        {
          postcssPlugin: 'test-plugin',
          Once: vi.fn()
        }
      ],
      name: 'test-config'
    }
  })

  describe('postCSSProcessor', () => {
    it('should process CSS code', async () => {
      const result = await processor.process(
        '.test { color: blue; }',
        '/path/to/file.css',
        mockConfig
      )

      expect(result.code).toBe('.processed { color: red; }')
      expect(result.map).toEqual({ mappings: 'test' })
      expect(result.config).toBe(mockConfig)
      expect(result.fromCache).toBe(false)
      expect(result.duration).toBeGreaterThanOrEqual(0)
    })

    it('should use cache when available', async () => {
      const cacheManager = new CacheManager()
      const cachedProcessor = new PostCSSProcessor({
        cache: true,
        cacheManager,
        verbose: true
      })

      const mockResult = {
        css: '.cached { color: red; }',
        map: { mappings: 'cached' }
      }

      mockProcess.mockResolvedValue(mockResult)

      // First call
      const result1 = await cachedProcessor.process(
        '.test { color: blue; }',
        '/path/to/file.css',
        mockConfig
      )

      // Second call should use cache
      const result2 = await cachedProcessor.process(
        '.test { color: blue; }',
        '/path/to/file.css',
        mockConfig
      )

      expect(result1.fromCache).toBe(false)
      expect(result2.fromCache).toBe(true)
      expect(result2.code).toBe(result1.code)
    })

    it('should handle SCSS files', async () => {
      const mockResult = {
        css: '.scss-processed { color: red; }',
        map: { mappings: 'scss' }
      }

      mockProcess.mockResolvedValue(mockResult)

      const result = await processor.process(
        '.scss-test { color: blue; }',
        '/path/to/file.scss',
        mockConfig
      )

      expect(result.code).toBe('.scss-processed { color: red; }')
    })

    it('should handle processing errors', async () => {
      mockProcess.mockRejectedValue(new Error('Processing failed'))

      await expect(
        processor.process('.invalid { color: blue; }', '/path/to/file.css', mockConfig)
      ).rejects.toThrow('Processing failed')
    })

    it('should use custom options from config', async () => {
      const configWithOptions: PostCSSConfig = {
        ...mockConfig,
        options: {
          from: '/custom/from.css',
          to: '/custom/to.css',
          map: { inline: true }
        }
      }

      const mockResult = {
        css: '.custom-options { color: red; }',
        map: { mappings: 'custom' }
      }

      mockProcess.mockResolvedValue(mockResult)

      await processor.process('.test { color: blue; }', '/path/to/file.css', configWithOptions)

      expect(mockProcess).toHaveBeenCalledWith(
        '.test { color: blue; }',
        expect.objectContaining({
          from: '/custom/from.css',
          to: '/custom/to.css',
          map: { inline: true }
        })
      )
    })
  })

  describe('createProcessor', () => {
    it('should create processor with default options', () => {
      const proc = createProcessor()
      expect(proc).toBeInstanceOf(PostCSSProcessor)
    })

    it('should create processor with custom options', () => {
      const cacheManager = new CacheManager()
      const proc = createProcessor({
        cache: true,
        cacheManager,
        verbose: true
      })
      expect(proc).toBeInstanceOf(PostCSSProcessor)
    })
  })

  describe('processCode', () => {
    it('should process code using helper function', async () => {
      const mockResult = {
        css: '.helper-processed { color: red; }',
        map: { mappings: 'helper' }
      }

      mockProcess.mockResolvedValue(mockResult)

      const result = await processCode('.test { color: blue; }', '/path/to/file.css', mockConfig)

      expect(result.code).toBe('.helper-processed { color: red; }')
      expect(result.config).toBe(mockConfig)
    })
  })

  describe('processBatch', () => {
    it('should process multiple files', async () => {
      const mockResult = {
        css: '.batch-processed { color: red; }',
        map: { mappings: 'batch' }
      }

      mockProcess.mockResolvedValue(mockResult)

      const files = [
        {
          code: '.test1 { color: blue; }',
          filePath: '/path/to/file1.css',
          config: mockConfig
        },
        {
          code: '.test2 { color: green; }',
          filePath: '/path/to/file2.css',
          config: mockConfig
        }
      ]

      const results = await processBatch(files)

      expect(results).toHaveLength(2)
      expect(results[0].code).toBe('.batch-processed { color: red; }')
      expect(results[1].code).toBe('.batch-processed { color: red; }')
    })
  })

  describe('safeProcessCode', () => {
    it('should return fallback on error', async () => {
      mockProcess.mockRejectedValue(new Error('Processing failed'))

      const result = await safeProcessCode(
        '.invalid { color: blue; }',
        '/path/to/file.css',
        mockConfig
      )

      expect(result.code).toBe('')
      expect(result.map).toBeUndefined()
      expect(result.config).toEqual({})
      expect(result.fromCache).toBe(false)
      expect(result.duration).toBe(0)
    })

    it('should return result when no error', async () => {
      const mockResult = {
        css: '.safe-processed { color: red; }',
        map: { mappings: 'safe' }
      }

      mockProcess.mockResolvedValue(mockResult)

      const result = await safeProcessCode(
        '.test { color: blue; }',
        '/path/to/file.css',
        mockConfig
      )

      expect(result.code).toBe('.safe-processed { color: red; }')
      expect(result.map).toEqual({ mappings: 'safe' })
    })
  })

  describe('parser selection', () => {
    it('should select correct parser for different file types', async () => {
      const mockResult = {
        css: '.parsed { color: red; }',
        map: { mappings: 'parsed' }
      }

      mockProcess.mockResolvedValue(mockResult)

      // Test CSS file
      await processor.process('.test { color: blue; }', '/path/to/file.css', mockConfig)
      expect(mockProcess).toHaveBeenCalledWith(
        '.test { color: blue; }',
        expect.objectContaining({
          parser: undefined
        })
      )

      // Test SCSS file
      await processor.process('.test { color: blue; }', '/path/to/file.scss', mockConfig)
      expect(mockProcess).toHaveBeenCalledWith(
        '.test { color: blue; }',
        expect.objectContaining({
          parser: 'postcss-scss-parser'
        })
      )
    })
  })

  describe('cache key generation', () => {
    it('should generate consistent cache keys', async () => {
      const cacheManager = new CacheManager()
      const cachedProcessor = new PostCSSProcessor({
        cache: true,
        cacheManager,
        verbose: true
      })

      const mockResult = {
        css: '.cached { color: red; }',
        map: { mappings: 'cached' }
      }

      mockProcess.mockResolvedValue(mockResult)

      // Reset mock call count
      mockProcess.mockClear()

      // Process same file twice
      await cachedProcessor.process('.test { color: blue; }', '/path/to/file.css', mockConfig)
      await cachedProcessor.process('.test { color: blue; }', '/path/to/file.css', mockConfig)

      // Should only call postcss.process once due to caching
      expect(mockProcess).toHaveBeenCalledTimes(1)
    })
  })
})
