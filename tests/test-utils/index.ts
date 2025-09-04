import type { MultiPostCSSOptions, PostCSSConfig } from '../../src/types'

/**
 * 测试工具函数
 */

/**
 * 创建测试用的 PostCSS 配置
 */
export function createTestConfig(name: string, plugins: any[] = []): PostCSSConfig {
  return {
    plugins,
    name,
    enabled: true
  }
}

/**
 * 创建测试用的插件选项
 */
export function createTestOptions(configs: Record<string, PostCSSConfig>): MultiPostCSSOptions {
  return {
    configs,
    verbose: true
  }
}

/**
 * 模拟的 PostCSS 插件
 */
export function mockPostCSSPlugin(name: string) {
  return {
    postcssPlugin: name,
    Once(root: any) {
    // 模拟插件处理
    }
  }
}

/**
 * 创建测试文件路径
 */
export const createTestFilePath = (path: string): string => `/test/project/${path}`

/**
 * 模拟文件内容
 */
export const mockFileContent = {
  css: '.test { color: red; }',
  scss: '.test { color: red; &__modifier { color: blue; } }',
  sass: '.test\n  color: red\n  &__modifier\n    color: blue'
}

/**
 * 等待异步操作
 */
export function waitFor(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * 创建模拟的 Vite 插件上下文
 */
export function createMockPluginContext() {
  return {
    resolveId: () => null,
    transform: () => null,
    load: () => null,
    handleHotUpdate: () => undefined,
    buildStart: () => {},
    buildEnd: () => {}
  }
}

/**
 * 创建模拟的模块上下文
 */
export function createMockModuleContext(id: string, importer?: string) {
  return {
    id,
    importer,
    type: 'shared' as const,
    pageId: 'test-page',
    timestamp: Date.now()
  }
}
