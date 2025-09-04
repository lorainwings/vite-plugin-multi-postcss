import type { ModuleContext, PostCSSConfig } from '../src/types'
import { beforeEach, describe, expect, it } from 'vitest'
import { createFileMatcher, FileMatcher, matchFile } from '../src/core/matcher'

describe('file Matcher', () => {
  let configs: Record<string, PostCSSConfig>
  let moduleContext: Map<string, ModuleContext>

  beforeEach(() => {
    configs = {
      website: {
        plugins: [],
        name: 'website',
        pattern: 'website',
        enabled: true
      },
      'xh-h5': {
        plugins: [],
        name: 'xh-h5',
        pattern: 'xh-h5',
        enabled: true
      },
      mobile: {
        plugins: [],
        name: 'mobile',
        patterns: ['mobile', 'h5'],
        enabled: true
      },
      disabled: {
        plugins: [],
        name: 'disabled',
        enabled: false
      }
    }

    moduleContext = new Map()
  })

  describe('fileMatcher', () => {
    let matcher: FileMatcher

    beforeEach(() => {
      matcher = new FileMatcher(configs, moduleContext)
    })

    it('should match by pattern', () => {
      const result = matcher.match('/src/pages/website/Home.vue')

      expect(result).toBeTruthy()
      expect(result?.config.name).toBe('website')
      expect(result?.type).toBe('pattern')
    })

    it('should match by multiple patterns', () => {
      const result = matcher.match('/src/pages/mobile/Home.vue')

      expect(result).toBeTruthy()
      expect(result?.config.name).toBe('mobile')
      expect(result?.type).toBe('pattern')
    })

    it('should match by key name', () => {
      const result = matcher.match('/src/pages/xh-h5/Home.vue')

      expect(result).toBeTruthy()
      expect(result?.config.name).toBe('xh-h5')
      expect(result?.type).toBe('pattern') // 现在子项目匹配优先，所以是 pattern 类型
    })

    it('should not match disabled configs', () => {
      // Create a matcher with only disabled configs
      const disabledConfigs = {
        disabled: {
          plugins: [],
          name: 'disabled',
          enabled: false
        }
      }
      const disabledMatcher = new FileMatcher(disabledConfigs, moduleContext)
      const result = disabledMatcher.match('/src/pages/disabled/Home.vue')

      expect(result).toBeFalsy()
    })

    it('should match shared components by context', () => {
      // Set up module context
      moduleContext.set('/src/components/Button.vue', {
        id: '/src/components/Button.vue',
        importer: '/src/pages/website/Home.vue',
        type: 'shared',
        pageId: 'website',
        timestamp: Date.now()
      })

      const result = matcher.match('/src/components/Button.vue')

      expect(result).toBeTruthy()
      expect(result?.config.name).toBe('website')
      expect(result?.type).toBe('context')
    })

    it('should match page components', () => {
      const result = matcher.match('/src/pages/website/components/Header.vue')

      expect(result).toBeTruthy()
      expect(result?.config.name).toBe('website')
      expect(result?.type).toBe('pattern') // 现在子项目匹配优先，所以是 pattern 类型
    })

    it('should match style files', () => {
      const result = matcher.match('/src/pages/website/styles/main.scss')

      expect(result).toBeTruthy()
      expect(result?.config.name).toBe('website')
      expect(result?.type).toBe('pattern') // 现在子项目匹配优先，所以是 pattern 类型
    })

    it('should fallback to first enabled config', () => {
      const result = matcher.match('/src/unknown/path/file.css')

      expect(result).toBeTruthy()
      expect(result?.config.name).toBe('website') // First enabled config
      expect(result?.type).toBe('fallback')
    })

    it('should return null when no configs are enabled', () => {
      const disabledConfigs = {
        disabled1: { plugins: [], enabled: false },
        disabled2: { plugins: [], enabled: false }
      }

      const disabledMatcher = new FileMatcher(disabledConfigs, moduleContext)
      const result = disabledMatcher.match('/src/path/file.css')

      expect(result).toBeNull()
    })
  })

  describe('createFileMatcher', () => {
    it('should create FileMatcher instance', () => {
      const matcher = createFileMatcher(configs, moduleContext)
      expect(matcher).toBeInstanceOf(FileMatcher)
    })
  })

  describe('matchFile', () => {
    it('should match file using helper function', () => {
      const result = matchFile('/src/pages/website/Home.vue', configs, moduleContext)

      expect(result).toBeTruthy()
      expect(result?.config.name).toBe('website')
    })

    it('should return null for unmatched files', () => {
      const emptyConfigs = {}
      const result = matchFile('/src/path/file.css', emptyConfigs, moduleContext)

      expect(result).toBeNull()
    })
  })

  describe('context matching', () => {
    let matcher: FileMatcher

    beforeEach(() => {
      matcher = new FileMatcher(configs, moduleContext)
    })

    it('should match shared component by importer context', () => {
      moduleContext.set('/src/components/Button.vue', {
        id: '/src/components/Button.vue',
        importer: '/src/pages/website/Home.vue',
        type: 'shared',
        pageId: 'website',
        timestamp: Date.now()
      })

      const result = matcher.match('/src/components/Button.vue')
      expect(result?.config.name).toBe('website')
    })

    it('should match shared component by URL importer', () => {
      const urlWithImporter =
        '/src/components/Button.vue?vue&type=style&importer=/src/pages/website/Home.vue'
      const result = matcher.match(urlWithImporter)

      expect(result?.config.name).toBe('website')
    })

    it('should match by component features (mobile)', () => {
      const result = matcher.match('/src/components/mobile/Button.vue')
      expect(result?.config.name).toBe('mobile')
    })

    it('should match by component features (desktop)', () => {
      const result = matcher.match('/src/components/desktop/Button.vue')
      expect(result?.config.name).toBe('website')
    })

    it('should use page aliases for matching', () => {
      const result = matcher.match('/src/pages/mobile/Home.vue')
      expect(result?.config.name).toBe('mobile')
    })
  })

  describe('edge cases', () => {
    let matcher: FileMatcher

    beforeEach(() => {
      matcher = new FileMatcher(configs, moduleContext)
    })

    it('should handle empty patterns', () => {
      const configsWithEmptyPatterns = {
        test: {
          plugins: [],
          name: 'test',
          patterns: [],
          enabled: true
        }
      }

      const testMatcher = new FileMatcher(configsWithEmptyPatterns, moduleContext)
      const result = testMatcher.match('/src/path/file.css')

      expect(result?.config.name).toBe('test') // Should fallback
    })

    it('should handle regex patterns', () => {
      const configsWithRegex = {
        test: {
          plugins: [],
          name: 'test',
          pattern: /\/src\/pages\/(.+)\//,
          enabled: true
        }
      }

      const testMatcher = new FileMatcher(configsWithRegex, moduleContext)
      const result = testMatcher.match('/src/pages/website/Home.vue')

      expect(result?.config.name).toBe('test')
    })

    it('should handle complex URL parameters', () => {
      const complexUrl =
        '/src/components/Button.vue?vue&type=style&index=0&scoped=a171d196&lang.scss&importer=/src/pages/website/Home.vue'
      const result = matcher.match(complexUrl)

      expect(result?.config.name).toBe('website')
    })
  })
})
