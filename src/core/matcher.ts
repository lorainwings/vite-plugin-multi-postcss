import type { MatchResult, ModuleContext, PostCSSConfig } from '../types'
import {
  extractImporterFromUrl,
  extractPageId,
  extractSubProjectId,
  isPageComponent,
  isSharedComponent,
  isStyleFileByPath,
  normalizePath,
  pathMatches
} from '../utils/path'

/**
 * 配置匹配器
 */

/**
 * 匹配结果类型
 */
type MatchType = 'pattern' | 'key' | 'context' | 'fallback'

/**
 * 文件匹配器
 */
export class FileMatcher {
  private configs: Record<string, PostCSSConfig>
  private moduleContext: Map<string, ModuleContext>
  private subProjectRootDirs: string[]

  constructor(
    configs: Record<string, PostCSSConfig>,
    moduleContext: Map<string, ModuleContext>,
    subProjectRootDirs: string[] = []
  ) {
    this.configs = configs
    this.moduleContext = moduleContext
    this.subProjectRootDirs = subProjectRootDirs
  }

  /**
   * 为文件匹配配置
   */
  match(filePath: string): MatchResult | null {
    const normalizedPath = normalizePath(filePath)

    // 优先子项目匹配
    let result = this.trySubProjectMatch(normalizedPath)
    if (result) return result

    // 其次模式匹配
    result = this.tryPatternMatch(normalizedPath)
    if (result) return result

    // 再次键名匹配
    result = this.tryKeyMatch(normalizedPath)
    if (result) return result

    // 尝试上下文匹配
    result = this.tryContextMatch(normalizedPath)
    if (result) return result

    // 尝试回退匹配
    return this.tryFallbackMatch(normalizedPath)
  }

  /**
   * 尝试子项目匹配
   */
  private trySubProjectMatch = (filePath: string): MatchResult | null => {
    // 从文件路径中提取子项目标识
    const subProjectId = extractSubProjectId(filePath, this.subProjectRootDirs)
    if (!subProjectId) {
      return null
    }

    // 查找对应的配置
    const config = this.configs[subProjectId]
    if (config && config.enabled) {
      return this.createMatchResult(config, subProjectId, subProjectId, 'pattern')
    }

    return null
  }

  /**
   * 尝试模式匹配
   */
  private tryPatternMatch = (filePath: string): MatchResult | null => {
    for (const [key, config] of Object.entries(this.configs)) {
      if (!config.enabled) continue

      // 检查单个模式
      if (config.pattern && pathMatches(filePath, config.pattern)) {
        return this.createMatchResult(config, key, config.pattern, 'pattern')
      }

      // 检查多个模式
      if (config.patterns) {
        for (const pattern of config.patterns) {
          if (pathMatches(filePath, pattern)) {
            return this.createMatchResult(config, key, pattern, 'pattern')
          }
        }
      }
    }

    return null
  }

  /**
   * 尝试键名匹配
   */
  private tryKeyMatch = (filePath: string): MatchResult | null => {
    for (const [key, config] of Object.entries(this.configs)) {
      if (!config.enabled) continue

      if (filePath.includes(key)) {
        return this.createMatchResult(config, key, key, 'key')
      }
    }

    return null
  }

  /**
   * 尝试上下文匹配
   */
  private tryContextMatch = (filePath: string): MatchResult | null => {
    // 共享组件匹配
    if (isSharedComponent(filePath)) {
      return this.matchSharedComponent(filePath)
    }

    // 页面组件匹配
    if (isPageComponent(filePath)) {
      return this.matchPageComponent(filePath)
    }

    // 样式文件匹配
    if (isStyleFileByPath(filePath)) {
      return this.matchStyleFile(filePath)
    }

    return null
  }

  /**
   * 尝试回退匹配
   */
  private tryFallbackMatch = (filePath: string): MatchResult | null => {
    const configs = Object.values(this.configs).filter((config) => config.enabled)

    if (configs.length === 0) {
      return null
    }

    // 使用第一个启用的配置作为回退
    const fallbackConfig = configs[0]
    if (!fallbackConfig) {
      return null
    }

    const fallbackKey =
      Object.keys(this.configs).find((key) => this.configs[key] === fallbackConfig) || 'fallback'

    return this.createMatchResult(fallbackConfig, fallbackKey, 'fallback', 'fallback')
  }

  /**
   * 匹配共享组件
   */
  private matchSharedComponent(filePath: string): MatchResult | null {
    const context = this.getModuleContext(filePath)

    if (context?.importer) {
      const pageId = this.extractPageIdFromPath(context.importer)
      if (pageId) {
        return this.matchByPageId(pageId)
      }
    }

    // 从URL参数中提取导入者信息
    const urlImporter = extractImporterFromUrl(filePath)
    if (urlImporter) {
      const pageId = this.extractPageIdFromPath(urlImporter)
      if (pageId) {
        return this.matchByPageId(pageId)
      }
    }

    // 从文件路径中提取页面标识
    const pageId = extractPageId(filePath)
    if (pageId) {
      return this.matchByPageId(pageId)
    }

    // 根据组件名称特征判断
    return this.matchByComponentFeatures(filePath)
  }

  /**
   * 匹配页面组件
   */
  private matchPageComponent(filePath: string): MatchResult | null {
    const pageId = extractPageId(filePath)

    if (pageId) {
      return this.matchByPageId(pageId)
    }

    return null
  }

  /**
   * 匹配样式文件
   */
  private matchStyleFile(filePath: string): MatchResult | null {
    const pageId = extractPageId(filePath)

    if (pageId) {
      return this.matchByPageId(pageId)
    }

    return null
  }

  /**
   * 根据页面ID匹配
   */
  private matchByPageId(pageId: string): MatchResult | null {
    // 直接匹配页面ID（需启用）
    if (this.configs[pageId]?.enabled) {
      return this.createMatchResult(this.configs[pageId], pageId, pageId, 'context')
    }

    // 尝试别名匹配
    const aliases = this.getPageAliases(pageId)
    for (const alias of aliases) {
      if (this.configs[alias]?.enabled) {
        return this.createMatchResult(this.configs[alias], alias, alias, 'context')
      }
    }

    return null
  }

  /**
   * 根据组件特征匹配
   */
  private matchByComponentFeatures(filePath: string): MatchResult | null {
    const normalizedPath = normalizePath(filePath)

    // 移动端特征
    if (this.hasMobileFeatures(normalizedPath)) {
      return this.matchByMobileFeatures()
    }

    // 桌面端特征
    if (this.hasDesktopFeatures(normalizedPath)) {
      return this.matchByDesktopFeatures()
    }

    return null
  }

  /**
   * 检查移动端特征
   */
  private hasMobileFeatures(filePath: string): boolean {
    const mobileKeywords = ['mobile', 'h5', 'xh', 'touch', 'responsive']
    return mobileKeywords.some((keyword) => filePath.includes(keyword))
  }

  /**
   * 检查桌面端特征
   */
  private hasDesktopFeatures(filePath: string): boolean {
    const desktopKeywords = ['desktop', 'web', 'pc', 'website']
    return desktopKeywords.some((keyword) => filePath.includes(keyword))
  }

  /**
   * 匹配移动端特征
   */
  private matchByMobileFeatures(): MatchResult | null {
    const mobileKeys = ['xh-h5', 'mobile', 'h5']

    for (const key of mobileKeys) {
      if (this.configs[key]) {
        return this.createMatchResult(this.configs[key], key, key, 'context')
      }
    }

    return null
  }

  /**
   * 匹配桌面端特征
   */
  private matchByDesktopFeatures(): MatchResult | null {
    const desktopKeys = ['website', 'desktop', 'web']

    for (const key of desktopKeys) {
      if (this.configs[key]) {
        return this.createMatchResult(this.configs[key], key, key, 'context')
      }
    }

    return null
  }

  /**
   * 获取页面别名
   */
  private getPageAliases(pageId: string): string[] {
    const aliasMap: Record<string, string[]> = {
      'xh-h5': ['mobile', 'h5'],
      website: ['desktop', 'web'],
      mobile: ['xh-h5', 'h5'],
      desktop: ['website', 'web'],
      h5: ['xh-h5', 'mobile'],
      web: ['website', 'desktop']
    }

    return aliasMap[pageId] || []
  }

  /**
   * 从路径中提取页面ID
   */
  private extractPageIdFromPath(path: string): string | null {
    return extractPageId(path)
  }

  /**
   * 获取模块上下文
   */
  private getModuleContext(filePath: string): ModuleContext | null {
    return this.moduleContext.get(filePath) || null
  }

  /**
   * 创建匹配结果
   */
  private createMatchResult(
    config: PostCSSConfig,
    key: string,
    pattern: string | RegExp,
    type: MatchType
  ): MatchResult {
    return {
      config,
      key,
      pattern: typeof pattern === 'string' ? pattern : pattern.toString(),
      type: type as any
    }
  }
}

/**
 * 创建文件匹配器
 */
export function createFileMatcher(
  configs: Record<string, PostCSSConfig>,
  moduleContext: Map<string, ModuleContext>,
  subProjectRootDirs: string[] = []
): FileMatcher {
  return new FileMatcher(configs, moduleContext, subProjectRootDirs)
}

/**
 * 匹配文件的辅助函数
 */
export function matchFile(
  filePath: string,
  configs: Record<string, PostCSSConfig>,
  moduleContext: Map<string, ModuleContext>
): MatchResult | null {
  const matcher = createFileMatcher(configs, moduleContext)
  return matcher.match(filePath)
}
