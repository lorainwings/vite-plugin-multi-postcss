import type { PostCSSConfig, ValidationResult } from '../types'

/**
 * 验证工具函数
 */

/**
 * 验证 PostCSS 配置
 */
export function validatePostCSSConfig(config: unknown): config is PostCSSConfig {
  if (!config || typeof config !== 'object') {
    return false
  }

  const c = config as Record<string, any>

  // 检查 plugins 属性
  if (!Array.isArray(c.plugins)) {
    return false
  }

  // 检查其他可选属性
  if (c.name !== undefined && typeof c.name !== 'string') {
    return false
  }

  if (c.pattern !== undefined && typeof c.pattern !== 'string') {
    return false
  }

  if (c.patterns !== undefined && !Array.isArray(c.patterns)) {
    return false
  }

  if (c.enabled !== undefined && typeof c.enabled !== 'boolean') {
    return false
  }

  return true
}

/**
 * 验证插件选项
 */
export function validatePluginOptions(options: unknown): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  if (!options || typeof options !== 'object') {
    errors.push('Options must be an object')
    return { valid: false, errors, warnings }
  }

  const opts = options as Record<string, any>

  // 检查 configs 属性（现在是可选的）
  if (opts.configs !== undefined && (typeof opts.configs !== 'object' || opts.configs === null)) {
    errors.push('configs must be an object')
  } else if (opts.configs) {
    // 只验证配置结构，不验证内容（内容在加载时验证）
    for (const [key, config] of Object.entries(opts.configs)) {
      if (
        typeof config !== 'string' &&
        typeof config !== 'object' &&
        typeof config !== 'function'
      ) {
        errors.push(`Config "${key}" must be a string, object, or function`)
      }

      // 检查是否有匹配模式
      if (
        typeof config === 'object' &&
        config !== null &&
        !(config as any).pattern &&
        !(config as any).patterns
      ) {
        warnings.push(`Config "${key}" has no pattern specified, will use key name as pattern`)
      }
    }
  }

  // 检查其他可选属性
  if (opts.include !== undefined && !isValidFilterPattern(opts.include)) {
    errors.push('include must be a valid filter pattern')
  }

  if (opts.exclude !== undefined && !isValidFilterPattern(opts.exclude)) {
    errors.push('exclude must be a valid filter pattern')
  }

  if (opts.verbose !== undefined && typeof opts.verbose !== 'boolean') {
    errors.push('verbose must be a boolean')
  }

  if (opts.cache !== undefined && typeof opts.cache !== 'boolean') {
    errors.push('cache must be a boolean')
  }

  if (opts.cacheDir !== undefined && typeof opts.cacheDir !== 'string') {
    errors.push('cacheDir must be a string')
  }

  if (opts.hmr !== undefined && typeof opts.hmr !== 'boolean') {
    errors.push('hmr must be a boolean')
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  }
}

/**
 * 检查是否为有效的过滤模式
 */
function isValidFilterPattern(pattern: unknown): boolean {
  if (typeof pattern === 'string') {
    return true
  }

  if (Array.isArray(pattern)) {
    return pattern.every((p) => typeof p === 'string' || p instanceof RegExp)
  }

  if (pattern instanceof RegExp) {
    return true
  }

  return false
}

/**
 * 验证文件路径
 */
export function validateFilePath(filePath: unknown): filePath is string {
  return typeof filePath === 'string' && filePath.length > 0
}

/**
 * 验证模块上下文
 */
export function validateModuleContext(context: unknown): boolean {
  if (!context || typeof context !== 'object') {
    return false
  }

  const ctx = context as Record<string, any>

  return (
    typeof ctx.id === 'string' &&
    (ctx.importer === undefined || typeof ctx.importer === 'string') &&
    ['shared', 'page', 'style', 'unknown'].includes(ctx.type) &&
    typeof ctx.timestamp === 'number'
  )
}

/**
 * 创建验证错误
 */
export function createValidationError(message: string, code: string = 'VALIDATION_ERROR'): Error {
  const error = new Error(message)
  error.name = 'ValidationError'
  ;(error as any).code = code
  return error
}

/**
 * 创建配置错误
 */
export function createConfigError(message: string, configKey?: string): Error {
  const fullMessage = configKey ? `[${configKey}] ${message}` : message
  const error = new Error(fullMessage)
  error.name = 'ConfigError'
  ;(error as any).code = 'CONFIG_ERROR'
  return error
}

/**
 * 创建处理错误
 */
export function createProcessingError(message: string, filePath: string): Error {
  const error = new Error(`[${filePath}] ${message}`)
  error.name = 'ProcessingError'
  ;(error as any).code = 'PROCESSING_ERROR'
  ;(error as any).filePath = filePath
  return error
}
