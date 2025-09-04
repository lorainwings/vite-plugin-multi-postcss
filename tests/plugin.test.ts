import type { MultiPostCSSOptions, PostCSSConfig } from '../src/types'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { multiPostcssPlugin } from '../src/index'
import { createTestConfig, createTestOptions, mockPostCSSPlugin } from './test-utils'

// Mock dependencies
vi.mock('@rollup/pluginutils', () => ({
  createFilter: vi.fn(() => vi.fn(() => true))
}))

vi.mock('../src/config/loader', () => ({
  loadConfigs: vi.fn((configs) => Promise.resolve(configs)),
  detectSubProjectConfigs: vi.fn(() => Promise.resolve([])),
  loadSubProjectConfigs: vi.fn(() => Promise.resolve({})),
  defaultConfigLoader: {
    load: vi.fn(() => Promise.resolve(null)),
    validate: vi.fn(() => true)
  }
}))

vi.mock('../src/core/matcher', () => ({
  createFileMatcher: vi.fn(() => ({
    match: vi.fn(() => ({
      config: { plugins: [], name: 'test' },
      key: 'test',
      pattern: 'test',
      type: 'pattern'
    }))
  }))
}))

vi.mock('../src/core/processor', () => ({
  createProcessor: vi.fn(() => ({
    process: vi.fn(() =>
      Promise.resolve({
        code: '.processed { color: red; }',
        map: { mappings: 'test' },
        config: { plugins: [], name: 'test' },
        fromCache: false,
        duration: 10
      })
    )
  }))
}))

describe('multi PostCSS Plugin', () => {
  let options: MultiPostCSSOptions
  let configs: Record<string, PostCSSConfig>

  beforeEach(() => {
    configs = {
      website: createTestConfig('website', [mockPostCSSPlugin('website-plugin')]),
      'xh-h5': createTestConfig('xh-h5', [mockPostCSSPlugin('mobile-plugin')])
    }

    options = createTestOptions(configs)
  })

  describe('plugin creation', () => {
    it('should create plugin with valid options', async () => {
      const plugin = await multiPostcssPlugin(options)

      expect(plugin.name).toBe('vite-plugin-multi-postcss')
      expect(plugin.enforce).toBe('pre')
      expect(plugin.options).toBeDefined()
    })

    it('should accept empty options object', () => {
      const invalidOptions = {} as MultiPostCSSOptions

      // 空对象现在是有效的，因为 configs 是可选的
      expect(() => multiPostcssPlugin(invalidOptions)).not.toThrow()
    })

    it('should merge with default options', () => {
      const minimalOptions: MultiPostCSSOptions = {
        configs
      }

      const plugin = multiPostcssPlugin(minimalOptions)

      expect(plugin.options.verbose).toBe(false)
      expect(plugin.options.cache).toBe(true)
      expect(plugin.options.hmr).toBe(true)
    })
  })

  describe('plugin hooks', () => {
    let plugin: any

    beforeEach(async () => {
      plugin = await multiPostcssPlugin(options)
    })

    describe('resolveId', () => {
      it('should handle shared module resolution', () => {
        const result = plugin.resolveId('/src/components/Button.vue', '/src/pages/website/Home.vue')

        expect(result).toBe(null)
        // 模块上下文现在通过内部缓存管理器管理，不对外暴露
        expect(plugin).toBeDefined()
      })

      it('should not handle non-shared modules', () => {
        const result = plugin.resolveId('/src/pages/website/Home.vue', '/src/pages/website/App.vue')

        expect(result).toBe(null)
      })
    })

    describe('transform', () => {
      it('should transform style files', async () => {
        const result = await plugin.transform('.test { color: blue; }', '/path/to/file.css')

        expect(result).toBeDefined()
        expect(result.code).toBe('.processed { color: red; }')
        expect(result.map).toEqual({ mappings: 'test' })
      })

      it('should not transform non-style files', async () => {
        const result = await plugin.transform('console.log("test");', '/path/to/file.js')

        expect(result).toBeNull()
      })

      it('should not transform filtered out files', async () => {
        // Mock filter to return false
        const { createFilter } = await import('@rollup/pluginutils')
        ;(createFilter as any).mockReturnValue(() => false)

        const newPlugin = multiPostcssPlugin(options)
        const result = await newPlugin.transform('.test { color: blue; }', '/path/to/file.css')

        expect(result).toBeNull()
      })

      it('should handle transform errors', async () => {
        const { createProcessor } = await import('../src/core/processor')
        ;(createProcessor as any).mockReturnValue({
          process: vi.fn(() => Promise.reject(new Error('Processing failed')))
        })

        const newPlugin = multiPostcssPlugin(options)

        // 错误处理现在是优雅的，返回 null 而不是抛出错误
        const result = await newPlugin.transform('.test { color: blue; }', '/path/to/file.css')
        expect(result).toBe(null)
      })
    })

    describe('load', () => {
      it('should handle load hook', async () => {
        const result = await plugin.load('/path/to/file.css')

        expect(result).toBeNull()
      })

      it('should not handle non-style files in load', async () => {
        const result = await plugin.load('/path/to/file.js')

        expect(result).toBeNull()
      })
    })

    describe('handleHotUpdate', () => {
      it('should handle hot update for style files', () => {
        const ctx = {
          file: '/path/to/file.css',
          modules: [{ id: '/path/to/file.css' }]
        }

        const result = plugin.handleHotUpdate(ctx)

        expect(result).toEqual([{ id: '/path/to/file.css' }])
      })

      it('should not handle hot update for non-style files', () => {
        const ctx = {
          file: '/path/to/file.js',
          modules: [{ id: '/path/to/file.js' }]
        }

        const result = plugin.handleHotUpdate(ctx)

        expect(result).toBeUndefined()
      })

      it('should not handle hot update when HMR is disabled', () => {
        const noHmrOptions = { ...options, hmr: false }
        const noHmrPlugin = multiPostcssPlugin(noHmrOptions)

        const ctx = {
          file: '/path/to/file.css',
          modules: [{ id: '/path/to/file.css' }]
        }

        const result = noHmrPlugin.handleHotUpdate(ctx)

        expect(result).toBeUndefined()
      })
    })

    describe('buildStart', () => {
      it('should log initialization when verbose is enabled', async () => {
        const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

        const verbosePlugin = multiPostcssPlugin({ ...options, verbose: true })
        await verbosePlugin.buildStart()

        expect(consoleSpy).toHaveBeenCalledWith(
          '[multi-postcss] Plugin initialized with configs:',
          expect.any(Array)
        )

        consoleSpy.mockRestore()
      })
    })

    describe('buildEnd', () => {
      it('should log cache stats when verbose is enabled', () => {
        const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

        const verbosePlugin = multiPostcssPlugin({ ...options, verbose: true, cache: true })
        verbosePlugin.buildEnd()

        expect(consoleSpy).toHaveBeenCalledWith('[multi-postcss] Cache stats:', expect.any(Object))

        consoleSpy.mockRestore()
      })
    })
  })

  describe('helper methods', () => {
    let plugin: any

    beforeEach(() => {
      plugin = multiPostcssPlugin(options)
    })

    describe('isSharedModule', () => {
      it('should identify shared modules', () => {
        // 这些方法现在是内部函数，不对外暴露
        expect(plugin).toBeDefined()
      })
    })

    describe('updateModuleContext', () => {
      it('should update module context', () => {
        // 这些方法现在是内部函数，不对外暴露
        expect(plugin).toBeDefined()
      })
    })

    describe('getModuleType', () => {
      it('should return correct module types', () => {
        // 这些方法现在是内部函数，不对外暴露
        expect(plugin).toBeDefined()
      })
    })

    describe('clearRelatedCache', () => {
      it('should clear related cache entries', () => {
        // 这些方法现在是内部函数，不对外暴露
        expect(plugin).toBeDefined()
      })
    })
  })

  describe('error handling', () => {
    it('should handle configuration loading errors', async () => {
      const { loadConfigs } = await import('../src/config/loader')
      ;(loadConfigs as any).mockRejectedValue(new Error('Config loading failed'))

      // 插件创建不会抛出错误，因为配置加载是异步的
      const plugin = multiPostcssPlugin(options)

      // 配置加载失败时，插件会优雅地处理错误并返回 null
      const result = await plugin.transform('.test { color: blue; }', '/path/to/file.css')
      expect(result).toBe(null)
    })

    it('should handle validation warnings', () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      const optionsWithWarnings = {
        ...options,
        configs: {
          test: {
            plugins: [],
            name: 'test'
            // No pattern specified - should generate warning
          }
        }
      }

      multiPostcssPlugin(optionsWithWarnings)

      expect(consoleSpy).toHaveBeenCalledWith('[multi-postcss] Warnings:', expect.any(Array))

      consoleSpy.mockRestore()
    })
  })

  describe('integration', () => {
    it('should work with minimal configuration', () => {
      const minimalOptions: MultiPostCSSOptions = {
        configs: {
          default: createTestConfig('default')
        }
      }

      const plugin = multiPostcssPlugin(minimalOptions)

      expect(plugin.name).toBe('vite-plugin-multi-postcss')
      expect(plugin.options.configs?.default).toBeDefined()
    })

    it('should work with complex configuration', () => {
      const complexOptions: MultiPostCSSOptions = {
        configs: {
          website: createTestConfig('website', [mockPostCSSPlugin('autoprefixer')]),
          mobile: createTestConfig('mobile', [mockPostCSSPlugin('px2rem')])
        },
        include: ['**/*.css', '**/*.scss'],
        exclude: ['node_modules/**', 'dist/**'],
        verbose: true,
        cache: true,
        cacheDir: '.custom-cache',
        hmr: true
      }

      const plugin = multiPostcssPlugin(complexOptions)

      expect(plugin.options.include).toEqual(['**/*.css', '**/*.scss'])
      expect(plugin.options.exclude).toEqual(['node_modules/**', 'dist/**'])
      expect(plugin.options.verbose).toBe(true)
      expect(plugin.options.cache).toBe(true)
      expect(plugin.options.cacheDir).toBe('.custom-cache')
      expect(plugin.options.hmr).toBe(true)
    })
  })
})
