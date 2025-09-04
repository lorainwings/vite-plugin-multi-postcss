import type { ConfigLoader, ConfigLoadMethod, PostCSSConfig, SubProjectConfig } from '../types'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import postcssrc from 'postcss-load-config'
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

      // 使用 postcss-load-config 加载配置
      const result = await postcssrc({}, fullPath)

      if (result && result.plugins) {
        // 从文件路径中提取配置名称
        const configName = this.extractConfigName(fullPath)

        const normalizedConfig: PostCSSConfig = {
          plugins: result.plugins,
          name: configName,
          enabled: true,
          options: result.options
        }

        console.warn(
          `[multi-postcss] Loaded config from ${fullPath}:`,
          JSON.stringify(normalizedConfig, null, 2)
        )

        if (validatePostCSSConfig(normalizedConfig)) {
          this.cache.set(configPath, normalizedConfig)
          return normalizedConfig
        } else {
          console.warn(`[multi-postcss] Config validation failed for ${fullPath}`)
        }
      } else {
        console.warn(`[multi-postcss] Failed to load config from ${fullPath}`)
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

  private extractConfigName(configPath: string): string {
    // 从路径中提取配置名称
    // 例如：/path/to/src/pages/website/postcss.config.js -> website
    const pathParts = configPath.split('/')

    // 查找可能的项目名称（在 postcss.config.js 之前的目录名）
    for (let i = pathParts.length - 2; i >= 0; i--) {
      const part = pathParts[i]
      if (
        part &&
        part !== 'src' &&
        part !== 'pages' &&
        part !== 'apps' &&
        part !== 'packages' &&
        part !== 'projects'
      ) {
        return part
      }
    }

    return 'unnamed'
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
export async function loadConfigFile(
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
    const loadedConfig = await loadConfigFile(config, loader)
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
  configPatterns: string[] = [
    'postcss.config.js',
    'postcss.config.mjs',
    'postcss.config.cjs',
    'postcss.config.ts'
  ]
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
