/*!
 * Author: HuiHaoHealth FE Team
 * Description: A powerful Vite plugin for multi-page PostCSS configuration with intelligent context detection
 */
import type {
  ModuleContext,
  MultiPostCSSOptions,
  MultiPostCSSPlugin,
  PostCSSConfig,
} from './types'
import { createFilter } from '@rollup/pluginutils'
import { loadConfigs } from './config/loader'
import { createFileMatcher } from './core/matcher'
import { createProcessor } from './core/processor'
import { CacheManager, ModuleContextCache } from './utils/cache'
import {
  extractPageId,
  isPageComponent,
  isSharedComponent,
  isStyleFile,
  normalizePath,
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
  configLoader: undefined as any,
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
      loadedConfigs = await loadConfigs(mergedOptions.configs, mergedOptions.configLoader)
    }
    return loadedConfigs
  }

  // 创建文件过滤器
  const filter = createFilter(mergedOptions.include, mergedOptions.exclude)

  // 创建处理器
  const processor = createProcessor({
    cache: mergedOptions.cache,
    cacheManager: cacheManager || undefined,
    verbose: mergedOptions.verbose,
  })

  const plugin: any = {
    name: 'vite-plugin-multi-postcss',
    enforce: 'pre',
    options: mergedOptions,
    moduleContext: moduleContextCache.getAll(),
    cache: new Map(),

    // 模块解析钩子
    resolveId(id: string, importer?: string) {
      if (importer && plugin.isSharedModule(id)) {
        plugin.updateModuleContext(id, importer)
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
        const matcher = createFileMatcher(configs, moduleContextCache.getAll())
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
          map: result.map,
        }
      }
      catch (error) {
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
          plugin.clearRelatedCache(file)
        }

        // 更新模块上下文
        plugin.updateModuleContext(file, file)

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
    },
  }

  // 添加辅助方法
  plugin.isSharedModule = (id: string): boolean => {
    return isSharedComponent(id)
  }

  plugin.updateModuleContext = (id: string, importer: string): void => {
    const context: ModuleContext = {
      id,
      importer,
      type: plugin.getModuleType(id),
      pageId: extractPageId(importer),
      timestamp: Date.now(),
    }

    moduleContextCache.set(id, context)
  }

  plugin.getModuleType = (id: string): ModuleContext['type'] => {
    if (isSharedComponent(id))
      return 'shared'
    if (isPageComponent(id))
      return 'page'
    if (isStyleFile(id))
      return 'style'
    return 'unknown'
  }

  plugin.clearRelatedCache = (filePath: string): void => {
    if (!cacheManager)
      return

    const normalizedPath = normalizePath(filePath)
    const stats = cacheManager.getStats()

    // 清除相关文件的缓存
    stats.keys.forEach((key) => {
      if (key.includes(normalizedPath)) {
        cacheManager.delete(key)
      }
    })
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
export {
  createFileMatcher,
} from './core/matcher'

export {
  createProcessor,
} from './core/processor'

/**
 * 导出类型
 */
export type {
  MatchResult,
  ModuleContext,
  MultiPostCSSOptions,
  PostCSSConfig,
  ProcessResult,
  ValidationResult,
} from './types'

export {
  CacheManager,
  ModuleContextCache,
} from './utils/cache'

export {
  validatePluginOptions,
  validatePostCSSConfig,
} from './utils/validation'
