import type { MultiPostCSSOptions, PostCSSConfig } from '../src/types'
import { describe, expect, it } from 'vitest'
import {
  createConfigError,
  createProcessingError,
  createValidationError,
  validateFilePath,
  validateModuleContext,
  validatePluginOptions,
  validatePostCSSConfig
} from '../src/utils/validation'

describe('validation Utilities', () => {
  describe('validatePostCSSConfig', () => {
    it('should validate valid PostCSS config', () => {
      const config: PostCSSConfig = {
        plugins: [],
        name: 'test',
        enabled: true
      }

      expect(validatePostCSSConfig(config)).toBe(true)
    })

    it('should reject invalid PostCSS config', () => {
      expect(validatePostCSSConfig(null)).toBe(false)
      expect(validatePostCSSConfig(undefined)).toBe(false)
      expect(validatePostCSSConfig({})).toBe(false)
      expect(validatePostCSSConfig({ plugins: 'invalid' })).toBe(false)
    })

    it('should validate config with optional properties', () => {
      const config: PostCSSConfig = {
        plugins: [],
        name: 'test',
        pattern: '*.css',
        patterns: ['*.scss', '*.sass'],
        enabled: true,
        options: { from: 'test.css' }
      }

      expect(validatePostCSSConfig(config)).toBe(true)
    })

    it('should reject config with invalid optional properties', () => {
      expect(validatePostCSSConfig({ plugins: [], name: 123 })).toBe(false)
      expect(validatePostCSSConfig({ plugins: [], pattern: 123 })).toBe(false)
      expect(validatePostCSSConfig({ plugins: [], patterns: 'invalid' })).toBe(false)
      expect(validatePostCSSConfig({ plugins: [], enabled: 'invalid' })).toBe(false)
    })
  })

  describe('validatePluginOptions', () => {
    it('should validate valid plugin options', () => {
      const options: MultiPostCSSOptions = {
        configs: {
          test: {
            plugins: [],
            name: 'test'
          }
        },
        include: ['**/*.css'],
        exclude: ['node_modules/**'],
        verbose: true,
        cache: true,
        cacheDir: '.cache',
        hmr: true
      }

      const result = validatePluginOptions(options)
      expect(result.valid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('should reject invalid plugin options', () => {
      const result = validatePluginOptions(null)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Options must be an object')
    })

    it('should reject options without configs', () => {
      const result = validatePluginOptions({})
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('configs must be an object')
    })

    it('should reject options with invalid configs', () => {
      const result = validatePluginOptions({
        configs: {
          invalid: { plugins: 'invalid' }
        }
      })
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Config "invalid" is invalid')
    })

    it('should reject options with invalid filter patterns', () => {
      const result = validatePluginOptions({
        configs: { test: { plugins: [] } },
        include: 123
      })
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('include must be a valid filter pattern')
    })

    it('should reject options with invalid boolean properties', () => {
      const result = validatePluginOptions({
        configs: { test: { plugins: [] } },
        verbose: 'invalid'
      })
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('verbose must be a boolean')
    })

    it('should generate warnings for configs without patterns', () => {
      const result = validatePluginOptions({
        configs: {
          test: { plugins: [] }
        }
      })
      expect(result.warnings).toContain('Config "test" has no pattern specified, will use key name as pattern')
    })
  })

  describe('validateFilePath', () => {
    it('should validate valid file paths', () => {
      expect(validateFilePath('/path/to/file.css')).toBe(true)
      expect(validateFilePath('relative/path.css')).toBe(true)
      expect(validateFilePath('file.css')).toBe(true)
    })

    it('should reject invalid file paths', () => {
      expect(validateFilePath('')).toBe(false)
      expect(validateFilePath(null as any)).toBe(false)
      expect(validateFilePath(undefined as any)).toBe(false)
      expect(validateFilePath(123 as any)).toBe(false)
    })
  })

  describe('validateModuleContext', () => {
    it('should validate valid module context', () => {
      const context = {
        id: 'test-id',
        importer: 'test-importer',
        type: 'shared' as const,
        timestamp: Date.now()
      }

      expect(validateModuleContext(context)).toBe(true)
    })

    it('should validate module context without importer', () => {
      const context = {
        id: 'test-id',
        type: 'page' as const,
        timestamp: Date.now()
      }

      expect(validateModuleContext(context)).toBe(true)
    })

    it('should reject invalid module context', () => {
      expect(validateModuleContext(null)).toBe(false)
      expect(validateModuleContext({})).toBe(false)
      expect(validateModuleContext({ id: 123 })).toBe(false)
      expect(validateModuleContext({ id: 'test', type: 'invalid' })).toBe(false)
      expect(validateModuleContext({ id: 'test', type: 'shared', timestamp: 'invalid' })).toBe(false)
    })
  })

  describe('error creation functions', () => {
    it('should create validation error', () => {
      const error = createValidationError('Test error', 'TEST_ERROR')

      expect(error.message).toBe('Test error')
      expect(error.name).toBe('ValidationError')
      expect((error as any).code).toBe('TEST_ERROR')
    })

    it('should create config error', () => {
      const error = createConfigError('Test error', 'test-config')

      expect(error.message).toBe('[test-config] Test error')
      expect(error.name).toBe('ConfigError')
      expect((error as any).code).toBe('CONFIG_ERROR')
    })

    it('should create processing error', () => {
      const error = createProcessingError('Test error', '/path/to/file.css')

      expect(error.message).toBe('[/path/to/file.css] Test error')
      expect(error.name).toBe('ProcessingError')
      expect((error as any).code).toBe('PROCESSING_ERROR')
      expect((error as any).filePath).toBe('/path/to/file.css')
    })
  })
})
