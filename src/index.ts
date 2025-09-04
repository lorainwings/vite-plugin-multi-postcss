import type { ModuleContext, MultiPostCSSOptions, MultiPostCSSPlugin, PostCSSConfig } from './types'
import process from 'node:process'
import { createFilter } from '@rollup/pluginutils'
import {
  defaultConfigLoader,
  detectSubProjectConfigs,
  loadConfigs,
  loadSubProjectConfigs
} from './config/loader'
import { createFileMatcher } from './core/matcher'
import { createProcessor } from './core/processor'
import { CacheManager, ModuleContextCache } from './utils/cache'
import {
  extractPageId,
  isPageComponent,
  isSharedComponent,
  isStyleFile,
  normalizePath
} from './utils/path'
import { createConfigError, validatePluginOptions } from './utils/validation'

/**
 * 默认选项
 */
const DEFAULT_OPTIONS: Required<Omit<MultiPostCSSOptions, 'configs'>> = {
  include: ['**/*.css', '**/*.scss', '**/*.sass', '**/*.less'],
  exclude: ['node_modules/**'],
  verbose: false,
  cache: true,
  cacheDir: '.vite-plugin-multi-postcss-cache',
  hmr: true,
  configLoader: defaultConfigLoader,
  autoDetectSubProjects: true,
  subProjectConfigPatterns: [
    'postcss.config.js',
    'postcss.config.mjs',
    'postcss.config.cjs',
    'postcss.config.ts'
  ],
  subProjectRootDirs: ['src/pages', 'src/apps', 'packages', 'apps', 'projects']
}

/**
 * 多页面 PostCSS 插件
 */
export function multiPostcssPlugin(options: MultiPostCSSOptions): MultiPostCSSPlugin {
  // 合并默认选项
  const mergedOptions = { ...DEFAULT_OPTIONS, ...options }

  // 验证选项
  const validation = validatePluginOptions(mergedOptions)
  if (!validation.valid) {
    throw createConfigError(`Invalid options: ${validation.errors.join(', ')}`)
  }

  if (validation.warnings.length > 0) {
    console.warn('[multi-postcss] Warnings:', validation.warnings)
  }

  // 创建缓存管理器
  const cacheManager = mergedOptions.cache ? new CacheManager() : undefined
  const moduleContextCache = new ModuleContextCache()

  // 延迟加载配置（在第一次使用时）
  let loadedConfigs: Record<string, PostCSSConfig> | null = null
  async function ensureConfigsLoaded() {
    if (!loadedConfigs) {
      if (mergedOptions.verbose) {
        console.warn('[multi-postcss] Loading configs...', mergedOptions.configs)
      }

      // 首先加载手动配置的 configs
      const manualConfigs = mergedOptions.configs || {}
      loadedConfigs = await loadConfigs(manualConfigs, mergedOptions.configLoader)

      // 如果启用了自动检测子项目配置
      if (mergedOptions.autoDetectSubProjects) {
        if (mergedOptions.verbose) {
          console.warn('[multi-postcss] Auto-detecting sub-project configs...')
        }

        try {
          // 检测子项目配置
          const subProjects = await detectSubProjectConfigs(
            process.cwd(),
            mergedOptions.subProjectConfigPatterns
          )

          if (mergedOptions.verbose && subProjects.length > 0) {
            console.warn(
              '[multi-postcss] Found sub-projects:',
              subProjects.map((p) => p.name)
            )
          }

          // 加载子项目配置
          const subProjectConfigs = await loadSubProjectConfigs(
            subProjects,
            mergedOptions.configLoader
          )

          // 合并配置，子项目配置优先级更高
          loadedConfigs = { ...loadedConfigs, ...subProjectConfigs }

          if (mergedOptions.verbose) {
            console.warn('[multi-postcss] Final loaded configs:', Object.keys(loadedConfigs))
          }
        } catch (error) {
          console.warn('[multi-postcss] Failed to auto-detect sub-project configs:', error)
        }
      }

      if (mergedOptions.verbose) {
        console.warn('[multi-postcss] Loaded configs:', loadedConfigs)
      }
    }
    return loadedConfigs
  }

  // 创建文件过滤器
  const filter = createFilter(mergedOptions.include, mergedOptions.exclude)

  // 创建处理器
  const processor = createProcessor({
    cache: mergedOptions.cache,
    cacheManager: cacheManager || undefined,
    verbose: mergedOptions.verbose
  })

  // 辅助函数
  const getModuleType = (id: string): ModuleContext['type'] => {
    if (isSharedComponent(id)) return 'shared'
    if (isPageComponent(id)) return 'page'
    if (isStyleFile(id)) return 'style'
    return 'unknown'
  }

  const updateModuleContext = (id: string, importer: string): void => {
    const context: ModuleContext = {
      id,
      importer,
      type: getModuleType(id),
      pageId: extractPageId(importer),
      timestamp: Date.now()
    }

    moduleContextCache.set(id, context)
  }

  const clearRelatedCache = (filePath: string): void => {
    if (!cacheManager) return

    const normalizedPath = normalizePath(filePath)
    const stats = cacheManager.getStats()

    // 清除相关文件的缓存
    stats.keys.forEach((key) => {
      if (key.includes(normalizedPath)) {
        cacheManager.delete(key)
      }
    })
  }

  const plugin = {
    name: 'vite-plugin-multi-postcss',
    enforce: 'pre' as const,

    // 模块解析钩子
    resolveId(id: string, importer?: string) {
      if (importer && isSharedComponent(id)) {
        updateModuleContext(id, importer)
      }
      return null
    },

    // 转换钩子
    async transform(code: string, id: string) {
      if (!filter(id)) {
        return null
      }

      if (!isStyleFile(id)) {
        return null
      }

      try {
        const configs = await ensureConfigsLoaded()
        const matcher = createFileMatcher(
          configs,
          moduleContextCache.getAll(),
          mergedOptions.subProjectRootDirs
        )
        const match = matcher.match(id)

        if (!match) {
          if (mergedOptions.verbose) {
            console.warn(`[multi-postcss] No config found for ${id}`)
          }
          return null
        }

        if (mergedOptions.verbose) {
          console.warn(`[multi-postcss] Processing ${id} with config: ${match.key}`)
        }

        const result = await processor.process(code, id, match.config)

        return {
          code: result.code,
          map: result.map
        }
      } catch (error) {
        console.error(`[multi-postcss] Error processing ${id}:`, error)
        throw error
      }
    },

    // 加载钩子（用于CSS模块等特殊处理）
    async load(id: string) {
      if (!filter(id) || !isStyleFile(id)) {
        return null
      }

      // 这里可以添加CSS模块的特殊处理逻辑
      return null
    },

    // 热更新钩子
    handleHotUpdate(ctx: any) {
      if (!mergedOptions.hmr) {
        return
      }

      const { file, modules } = ctx

      if (isStyleFile(file)) {
        // 清除相关缓存
        if (cacheManager) {
          clearRelatedCache(file)
        }

        // 更新模块上下文
        updateModuleContext(file, file)

        return modules
      }

      return undefined
    },

    // 构建开始钩子
    async buildStart() {
      if (mergedOptions.verbose) {
        const configs = await ensureConfigsLoaded()
        console.warn('[multi-postcss] Plugin initialized with configs:', Object.keys(configs))
      }
    },

    // 构建结束钩子
    buildEnd() {
      if (cacheManager && mergedOptions.verbose) {
        const stats = cacheManager.getStats()
        console.warn('[multi-postcss] Cache stats:', stats)
      }
    }
  }

  return plugin
}

/**
 * 默认导出
 */
export default multiPostcssPlugin

/**
 * 导出工具函数
 */
export { createFileMatcher } from './core/matcher'

export { createProcessor } from './core/processor'

/**
 * 导出类型
 */
export type {
  MatchResult,
  ModuleContext,
  MultiPostCSSOptions,
  PostCSSConfig,
  ProcessResult,
  ValidationResult
} from './types'

export { CacheManager, ModuleContextCache } from './utils/cache'

export { validatePluginOptions, validatePostCSSConfig } from './utils/validation'
