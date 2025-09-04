// 简化的类型定义，避免外部依赖
type Plugin = any
type AcceptedPlugin = any
type ProcessOptions = any
type FilterPattern = string | RegExp | (string | RegExp)[]

/**
 * PostCSS 配置选项
 */
export interface PostCSSConfig {
  /** PostCSS 插件数组 */
  plugins: AcceptedPlugin[]
  /** 配置名称 */
  name?: string
  /** 匹配模式（字符串或正则表达式） */
  pattern?: string | RegExp
  /** 匹配模式（数组） */
  patterns?: (string | RegExp)[]
  /** 是否启用 */
  enabled?: boolean
  /** 自定义选项 */
  options?: ProcessOptions
}

/**
 * 插件选项
 */
export interface MultiPostCSSOptions {
  /** PostCSS 配置对象 */
  configs: Record<string, PostCSSConfig>
  /** 包含的文件模式 */
  include?: FilterPattern
  /** 排除的文件模式 */
  exclude?: FilterPattern
  /** 是否启用详细日志 */
  verbose?: boolean
  /** 是否启用缓存 */
  cache?: boolean
  /** 缓存目录 */
  cacheDir?: string
  /** 是否启用热更新 */
  hmr?: boolean
  /** 自定义配置加载器 */
  configLoader?: ConfigLoader
}

/**
 * 配置加载器接口
 */
export interface ConfigLoader {
  /** 加载配置 */
  load: (config: string | PostCSSConfig | (() => PostCSSConfig | Promise<PostCSSConfig>)) => Promise<PostCSSConfig | null>
  /** 检查配置是否有效 */
  validate: (config: unknown) => config is PostCSSConfig
}

/**
 * 模块上下文信息
 */
export interface ModuleContext {
  /** 模块ID */
  id: string
  /** 导入者路径 */
  importer?: string
  /** 模块类型 */
  type: 'shared' | 'page' | 'style' | 'unknown'
  /** 页面标识 */
  pageId?: string | null
  /** 时间戳 */
  timestamp: number
}

/**
 * 缓存项
 */
export interface CacheItem {
  /** 处理后的代码 */
  code: string
  /** Source map */
  map?: any
  /** 使用的配置 */
  config: PostCSSConfig
  /** 时间戳 */
  timestamp: number
  /** 文件哈希 */
  hash: string
  /** 是否来自缓存 */
  fromCache: boolean
}

/**
 * 文件匹配结果
 */
export interface MatchResult {
  /** 匹配的配置 */
  config: PostCSSConfig
  /** 匹配的键名 */
  key: string
  /** 匹配的模式 */
  pattern: string | RegExp
  /** 匹配类型 */
  type: 'pattern' | 'key' | 'context' | 'fallback'
}

/**
 * 处理结果
 */
export interface ProcessResult {
  /** 处理后的代码 */
  code: string
  /** Source map */
  map?: any
  /** 使用的配置 */
  config: PostCSSConfig
  /** 是否来自缓存 */
  fromCache: boolean
  /** 处理时间（毫秒） */
  duration: number
}

/**
 * 错误信息
 */
export interface PluginError extends Error {
  /** 文件路径 */
  filePath: string
  /** 错误类型 */
  type: 'config' | 'processing' | 'validation'
  /** 错误代码 */
  code: string
}

/**
 * 插件实例
 */
export interface MultiPostCSSPlugin extends Plugin {
  /** 插件名称 */
  name: 'vite-plugin-multi-postcss'
  /** 强制优先级 */
  enforce: 'pre'
  /** 配置选项 */
  options: MultiPostCSSOptions
  /** 模块上下文映射 */
  moduleContext: Map<string, ModuleContext>
  /** 缓存映射 */
  cache: Map<string, CacheItem>
}

/**
 * 配置验证结果
 */
export interface ValidationResult {
  /** 是否有效 */
  valid: boolean
  /** 错误信息 */
  errors: string[]
  /** 警告信息 */
  warnings: string[]
}

/**
 * 支持的样式文件扩展名
 */
export type StyleFileExtension = '.css' | '.scss' | '.sass' | '.less' | '.styl'

/**
 * 支持的解析器类型
 */
export type ParserType = 'css' | 'scss' | 'sass' | 'less' | 'stylus'

/**
 * 页面类型
 */
export type PageType = 'mobile' | 'desktop' | 'website' | 'h5' | 'unknown'

/**
 * 配置加载方式
 */
export type ConfigLoadMethod = 'file' | 'inline' | 'function' | 'auto'

/**
 * 子项目配置信息
 */
export interface SubProjectConfig {
  /** 子项目名称 */
  name: string
  /** 子项目根目录 */
  rootDir: string
  /** PostCSS 配置文件路径 */
  configPath?: string
  /** 是否启用 */
  enabled?: boolean
}

/**
 * 扩展的插件选项
 */
export interface ExtendedMultiPostCSSOptions extends MultiPostCSSOptions {
  /** 子项目配置 */
  subProjects?: SubProjectConfig[]
  /** 是否自动检测子项目配置 */
  autoDetectSubProjects?: boolean
  /** 子项目配置文件名称模式 */
  subProjectConfigPatterns?: string[]
}
