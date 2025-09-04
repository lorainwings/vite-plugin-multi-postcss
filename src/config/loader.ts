import type { ConfigLoader, ConfigLoadMethod, PostCSSConfig, SubProjectConfig } from '../types'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { validatePostCSSConfig } from '../utils/validation'

/**
 * 配置加载器实现
 */

/**
 * 文件配置加载器
 */
export class FileConfigLoader implements ConfigLoader {
  private cache = new Map<string, PostCSSConfig>()

  async load(
    config: string | PostCSSConfig | (() => PostCSSConfig | Promise<PostCSSConfig>)
  ): Promise<PostCSSConfig | null> {
    try {
      // 直接传入对象时
      if (typeof config === 'object' && config !== null) {
        return this.validate(config) ? config : null
      }

      // 仅支持字符串路径
      if (typeof config !== 'string') return null

      const configPath = config
      // 检查缓存
      if (this.cache.has(configPath)) return this.cache.get(configPath)!

      const fullPath = resolve(configPath)
      console.warn(`[multi-postcss] Trying to load config from: ${fullPath}`)
      if (!existsSync(fullPath)) {
        console.warn(`[multi-postcss] Config file not found: ${fullPath}`)
        return null
      }

      const content = readFileSync(fullPath, 'utf-8')
      const parsed = this.parseConfig(content, fullPath)

      if (parsed) {
        console.warn(
          `[multi-postcss] Loaded config from ${fullPath}:`,
          JSON.stringify(parsed, null, 2)
        )
        if (validatePostCSSConfig(parsed)) {
          this.cache.set(configPath, parsed)
          return parsed
        } else {
          console.warn(`[multi-postcss] Config validation failed for ${fullPath}`)
        }
      } else {
        console.warn(`[multi-postcss] Failed to parse config from ${fullPath}`)
      }

      return null
    } catch (error) {
      console.warn('Failed to load config:', error)
      return null
    }
  }

  validate(config: unknown): config is PostCSSConfig {
    return validatePostCSSConfig(config)
  }

  private parseConfig(content: string, filePath: string): PostCSSConfig | null {
    const ext = filePath.split('.').pop()?.toLowerCase()

    try {
      switch (ext) {
        case 'js':
        case 'mjs':
        case 'cjs':
          return this.parseJavaScriptConfig(content, filePath)
        case 'json':
          return this.parseJsonConfig(content)
        case 'ts':
          return this.parseTypeScriptConfig(content, filePath)
        default:
          return this.parseJsonConfig(content)
      }
    } catch (error) {
      console.warn(`Failed to parse config from ${filePath}:`, error)
      return null
    }
  }

  private parseJavaScriptConfig(content: string, filePath: string): PostCSSConfig | null {
    try {
      // 使用 Function 构造函数替代 eval，更安全
      const moduleExports = new Function(`
        const module = { exports: {} };
        const exports = module.exports;
        ${content}
        return module.exports;
      `)()

      if (moduleExports && typeof moduleExports === 'object') {
        return this.normalizeConfig(moduleExports)
      }

      return null
    } catch (error) {
      console.warn(`Failed to parse JavaScript config from ${filePath}:`, error)
      return null
    }
  }

  private parseJsonConfig(content: string): PostCSSConfig | null {
    try {
      const config = JSON.parse(content)
      return this.normalizeConfig(config)
    } catch (error) {
      console.warn('Failed to parse JSON config:', error)
      return null
    }
  }

  private parseTypeScriptConfig(content: string, filePath: string): PostCSSConfig | null {
    // 简单的TypeScript配置解析（实际项目中可能需要编译）
    try {
      // 移除TypeScript类型注解
      const jsContent = content
        .replace(/:[\w[\]<>|&\s]+(?=[=,;])/g, '')
        .replace(/interface\s+\w+\s*\{[^}]*\}/g, '')
        .replace(/type\s+\w+\s*=[^;]+;/g, '')

      return this.parseJavaScriptConfig(jsContent, filePath)
    } catch (error) {
      console.warn(`Failed to parse TypeScript config from ${filePath}:`, error)
      return null
    }
  }

  private normalizeConfig(config: any): PostCSSConfig | null {
    if (!config || typeof config !== 'object') {
      return null
    }

    // 处理不同的配置格式
    if (Array.isArray(config)) {
      // 如果配置是数组，假设是插件数组
      return {
        plugins: config,
        name: 'unnamed'
      }
    }

    if (config.plugins) {
      return {
        plugins: Array.isArray(config.plugins) ? config.plugins : [config.plugins],
        name: config.name || 'unnamed',
        pattern: config.pattern,
        patterns: config.patterns,
        enabled: config.enabled !== false,
        options: config.options
      }
    }

    // 如果配置对象本身包含插件属性
    const pluginKeys = Object.keys(config).filter(
      (key) =>
        typeof config[key] === 'function' ||
        (typeof config[key] === 'object' && config[key] !== null)
    )

    if (pluginKeys.length > 0) {
      return {
        plugins: pluginKeys.map((key) => config[key]),
        name: 'unnamed'
      }
    }

    return null
  }
}

/**
 * 内联配置加载器
 */
export class InlineConfigLoader implements ConfigLoader {
  async load(
    config: string | PostCSSConfig | (() => PostCSSConfig | Promise<PostCSSConfig>)
  ): Promise<PostCSSConfig | null> {
    if (typeof config === 'object' && config !== null && validatePostCSSConfig(config)) {
      return config
    }
    return null
  }

  validate(config: unknown): config is PostCSSConfig {
    return validatePostCSSConfig(config)
  }
}

/**
 * 函数配置加载器
 */
export class FunctionConfigLoader implements ConfigLoader {
  async load(
    config: string | PostCSSConfig | (() => PostCSSConfig | Promise<PostCSSConfig>)
  ): Promise<PostCSSConfig | null> {
    if (typeof config === 'function') {
      try {
        const result = await config()
        if (validatePostCSSConfig(result)) {
          return result
        }
      } catch (error) {
        console.warn('Failed to load function config:', error)
      }
    }
    return null
  }

  validate(config: unknown): config is PostCSSConfig {
    return typeof config === 'function'
  }
}

/**
 * 自动配置加载器
 */
export class AutoConfigLoader implements ConfigLoader {
  private fileLoader = new FileConfigLoader()
  private inlineLoader = new InlineConfigLoader()
  private functionLoader = new FunctionConfigLoader()

  async load(config: any): Promise<PostCSSConfig | null> {
    // 尝试不同的加载方式
    if (typeof config === 'string') {
      // 文件路径
      return this.fileLoader.load(config)
    }

    if (typeof config === 'function') {
      // 函数配置
      return this.functionLoader.load(config)
    }

    if (typeof config === 'object' && config !== null) {
      // 内联配置
      return this.inlineLoader.load(config)
    }

    return null
  }

  validate(config: unknown): config is PostCSSConfig {
    return (
      this.fileLoader.validate(config) ||
      this.inlineLoader.validate(config) ||
      this.functionLoader.validate(config)
    )
  }
}

/**
 * 配置加载器工厂
 */
export class ConfigLoaderFactory {
  static create(method: ConfigLoadMethod): ConfigLoader {
    switch (method) {
      case 'file':
        return new FileConfigLoader()
      case 'inline':
        return new InlineConfigLoader()
      case 'function':
        return new FunctionConfigLoader()
      case 'auto':
      default:
        return new AutoConfigLoader()
    }
  }
}

/**
 * 默认配置加载器
 */
export const defaultConfigLoader = new AutoConfigLoader()

/**
 * 加载配置的辅助函数
 */
export async function loadConfig(
  config: any,
  loader: ConfigLoader = defaultConfigLoader
): Promise<PostCSSConfig | null> {
  return loader.load(config)
}

/**
 * 批量加载配置
 */
export async function loadConfigs(
  configs: Record<string, any>,
  loader: ConfigLoader = defaultConfigLoader
): Promise<Record<string, PostCSSConfig>> {
  const results: Record<string, PostCSSConfig> = {}

  for (const [key, config] of Object.entries(configs)) {
    const loadedConfig = await loadConfig(config, loader)
    if (loadedConfig) {
      results[key] = loadedConfig
    }
  }

  return results
}

/**
 * 检测子项目 PostCSS 配置
 */
export async function detectSubProjectConfigs(
  rootDir: string = process.cwd(),
  configPatterns: string[] = ['postcss.config.*', 'postcss.config']
): Promise<SubProjectConfig[]> {
  const subProjects: SubProjectConfig[] = []

  try {
    // 检测常见的子项目目录结构
    const commonSubDirs = ['src/pages', 'src/apps', 'packages', 'apps', 'projects']

    for (const subDir of commonSubDirs) {
      const subDirPath = resolve(rootDir, subDir)
      if (existsSync(subDirPath)) {
        // 检查子目录下的项目
        const subItems = readdirSync(subDirPath)
        for (const item of subItems) {
          const itemPath = resolve(subDirPath, item)
          if (existsSync(itemPath) && statSync(itemPath).isDirectory()) {
            // 检查是否有 PostCSS 配置文件
            for (const pattern of configPatterns) {
              const configPath = resolve(itemPath, pattern)
              if (existsSync(configPath)) {
                subProjects.push({
                  name: item,
                  rootDir: itemPath,
                  configPath,
                  enabled: true
                })
                break
              }
            }
          }
        }
      }
    }
  } catch (error) {
    console.warn('Failed to detect sub-project configs:', error)
  }

  return subProjects
}

/**
 * 加载子项目配置
 */
export async function loadSubProjectConfigs(
  subProjects: SubProjectConfig[],
  loader: ConfigLoader = defaultConfigLoader
): Promise<Record<string, PostCSSConfig>> {
  const configs: Record<string, PostCSSConfig> = {}

  for (const subProject of subProjects) {
    if (subProject.enabled && subProject.configPath) {
      try {
        const config = await loader.load(subProject.configPath)
        if (config) {
          configs[subProject.name] = config
        }
      } catch (error) {
        console.warn(`Failed to load config for sub-project ${subProject.name}:`, error)
      }
    }
  }

  return configs
}
