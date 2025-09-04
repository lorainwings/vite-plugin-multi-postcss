import type { PostCSSConfig, ProcessResult } from '../types'
import type { CacheManager } from '../utils/cache'
import postcssScss from 'postcss-scss'
import { memoize } from '../utils/functional'
import { generateFileHash, getParserType } from '../utils/path'

/**
 * PostCSS 处理器
 */

/**
 * 处理器选项
 */
interface ProcessorOptions {
  cache?: boolean | undefined
  cacheManager?: CacheManager | undefined
  verbose?: boolean | undefined
}

/**
 * PostCSS 处理器类
 */
export class PostCSSProcessor {
  private cacheManager?: CacheManager | undefined
  private verbose: boolean

  constructor(options: ProcessorOptions = {}) {
    this.cacheManager = options.cacheManager
    this.verbose = options.verbose || false
  }

  /**
   * 处理CSS代码
   */
  async process(
    code: string,
    filePath: string,
    config: PostCSSConfig
  ): Promise<ProcessResult> {
    const startTime = Date.now()

    // 检查缓存
    if (this.cacheManager) {
      const cacheKey = this.createCacheKey(filePath, config, code)
      const cached = this.cacheManager.get(cacheKey)

      if (cached) {
        if (this.verbose) {
          console.warn(`[multi-postcss] Using cached result for ${filePath}`)
        }

        return {
          code: cached.code,
          map: cached.map,
          config,
          fromCache: true,
          duration: Date.now() - startTime
        }
      }
    }

    // 处理代码
    const result = await this.processCode(code, filePath, config)

    // 缓存结果
    if (this.cacheManager) {
      const cacheKey = this.createCacheKey(filePath, config, code)
      this.cacheManager.set(cacheKey, {
        code: result.code,
        map: result.map,
        config,
        fromCache: false
      })
    }

    return {
      ...result,
      config,
      fromCache: false,
      duration: Date.now() - startTime
    }
  }

  /**
   * 处理代码的核心逻辑
   */
  private async processCode(
    code: string,
    filePath: string,
    config: PostCSSConfig
  ): Promise<{ code: string, map?: any }> {
    try {
      const parser = this.getParser(filePath)
      const options = this.getProcessOptions(filePath, config)

      // 使用 PostCSS v8 API（向后兼容）
      const postcss = await import('postcss')
      const runner = (postcss as any).default || (postcss as any)
      if (typeof runner !== 'function')
        throw new TypeError('Unsupported PostCSS version')

      const result = await runner(config.plugins).process(code, {
        ...options,
        parser
      })

      return {
        code: result.css,
        map: result.map
      }
    }
    catch (error) {
      if (this.verbose) {
        console.error(`[multi-postcss] Processing error for ${filePath}:`, error)
        console.error(`[multi-postcss] Error details:`, (error as Error).message)
        console.error(`[multi-postcss] File content preview:`, `${code.substring(0, 200)}...`)
      }
      throw error
    }
  }

  /**
   * 获取解析器
   */
  private getParser(filePath: string): any {
    const parserType = getParserType(filePath)

    switch (parserType) {
      case 'scss':
      case 'sass':
        return postcssScss
      case 'less':
        // 这里可以添加 less 解析器
        return undefined
      case 'stylus':
        // 这里可以添加 stylus 解析器
        return undefined
      default:
        return undefined
    }
  }

  /**
   * 获取处理选项
   */
  private getProcessOptions(filePath: string, config: PostCSSConfig): any {
    const baseOptions = {
      from: filePath,
      to: filePath,
      map: { inline: false }
    }

    // 合并自定义选项
    if (config.options) {
      return { ...baseOptions, ...config.options }
    }

    return baseOptions
  }

  /**
   * 创建缓存键
   */
  private createCacheKey(filePath: string, config: PostCSSConfig, code: string): string {
    const configHash = generateFileHash(JSON.stringify(config))
    const contentHash = generateFileHash(code)
    return `${filePath}:${configHash}:${contentHash}`
  }
}

/**
 * 创建处理器
 */
export function createProcessor(options: ProcessorOptions = {}): PostCSSProcessor {
  return new PostCSSProcessor(options)
}

/**
 * 处理代码的辅助函数
 */
export async function processCode(code: string, filePath: string, config: PostCSSConfig, options: ProcessorOptions = {}): Promise<ProcessResult> {
  const processor = createProcessor(options)
  return processor.process(code, filePath, config)
}

/**
 * 批量处理代码
 */
export async function processBatch(files: Array<{ code: string, filePath: string, config: PostCSSConfig }>, options: ProcessorOptions = {}): Promise<ProcessResult[]> {
  const processor = createProcessor(options)

  const results = await Promise.all(
    files.map(({ code, filePath, config }) =>
      processor.process(code, filePath, config)
    )
  )

  return results
}

/**
 * 安全处理代码（带错误处理）
 */
export function safeProcessCode(code: string, filePath: string, config: PostCSSConfig): Promise<ProcessResult> {
  return processCode(code, filePath, config).catch(() => ({
    code: '',
    map: undefined,
    config: {} as PostCSSConfig,
    fromCache: false,
    duration: 0
  }))
}

/**
 * 记忆化处理器
 */
export const memoizedProcessor = memoize(
  processCode,
  (code: string, filePath: string, config: PostCSSConfig) =>
    `${filePath}:${generateFileHash(code)}:${generateFileHash(JSON.stringify(config))}`
)
