import type { PostCSSConfig } from '../src/types'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createProcessor, PostCSSProcessor, processBatch, processCode, safeProcessCode } from '../src/core/processor'
import { CacheManager } from '../src/utils/cache'

// Mock postcss
vi.mock('postcss', () => ({
  default: {
    process: vi.fn(),
    Processor: vi.fn()
  }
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
      const mockResult = {
        css: '.processed { color: red; }',
        map: { mappings: 'test' }
      }

      const postcss = await import('postcss');
      (postcss.default.process as any).mockResolvedValue(mockResult)

      const result = await processor.process(
        '.test { color: blue; }',
        '/path/to/file.css',
        mockConfig
      )

      expect(result.code).toBe('.processed { color: red; }')
      expect(result.map).toEqual({ mappings: 'test' })
      expect(result.config).toBe(mockConfig)
      expect(result.fromCache).toBe(false)
      expect(result.duration).toBeGreaterThan(0)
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

      const postcss = await import('postcss');
      (postcss.default.process as any).mockResolvedValue(mockResult)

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

      const postcss = await import('postcss');
      (postcss.default.process as any).mockResolvedValue(mockResult)

      const result = await processor.process(
        '.scss-test { color: blue; }',
        '/path/to/file.scss',
        mockConfig
      )

      expect(result.code).toBe('.scss-processed { color: red; }')
    })

    it('should handle processing errors', async () => {
      const postcss = await import('postcss');
      (postcss.default.process as any).mockRejectedValue(new Error('Processing failed'))

      await expect(
        processor.process(
          '.invalid { color: blue; }',
          '/path/to/file.css',
          mockConfig
        )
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

      const postcss = await import('postcss');
      (postcss.default.process as any).mockResolvedValue(mockResult)

      await processor.process(
        '.test { color: blue; }',
        '/path/to/file.css',
        configWithOptions
      )

      expect(postcss.default.process).toHaveBeenCalledWith(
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

      const postcss = await import('postcss');
      (postcss.default.process as any).mockResolvedValue(mockResult)

      const result = await processCode(
        '.test { color: blue; }',
        '/path/to/file.css',
        mockConfig
      )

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

      const postcss = await import('postcss');
      (postcss.default.process as any).mockResolvedValue(mockResult)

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
      const postcss = await import('postcss');
      (postcss.default.process as any).mockRejectedValue(new Error('Processing failed'))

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

      const postcss = await import('postcss');
      (postcss.default.process as any).mockResolvedValue(mockResult)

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

      const postcss = await import('postcss');
      (postcss.default.process as any).mockResolvedValue(mockResult)

      // Test CSS file
      await processor.process('.test { color: blue; }', '/path/to/file.css', mockConfig)
      expect(postcss.default.process).toHaveBeenCalledWith(
        '.test { color: blue; }',
        expect.objectContaining({
          parser: undefined
        })
      )

      // Test SCSS file
      await processor.process('.test { color: blue; }', '/path/to/file.scss', mockConfig)
      expect(postcss.default.process).toHaveBeenCalledWith(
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

      const postcss = await import('postcss');
      (postcss.default.process as any).mockResolvedValue(mockResult)

      // Process same file twice
      await cachedProcessor.process('.test { color: blue; }', '/path/to/file.css', mockConfig)
      await cachedProcessor.process('.test { color: blue; }', '/path/to/file.css', mockConfig)

      // Should only call postcss.process once due to caching
      expect(postcss.default.process).toHaveBeenCalledTimes(1)
    })
  })
})
