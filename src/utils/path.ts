import type { ParserType, StyleFileExtension } from '../types'
import { basename, dirname, extname, join, resolve } from 'node:path'

/**
 * 路径处理工具函数
 */

/**
 * 标准化路径
 */
export function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, '/')
}

/**
 * 解析路径
 */
export const resolvePath = (...paths: string[]): string => resolve(...paths)

/**
 * 获取目录名
 */
export const getDirname = (filePath: string): string => dirname(filePath)

/**
 * 获取文件名
 */
export const getBasename = (filePath: string, ext?: string): string => basename(filePath, ext)

/**
 * 获取扩展名
 */
export const getExtname = (filePath: string): string => extname(filePath)

/**
 * 连接路径
 */
export const joinPath = (...paths: string[]): string => join(...paths)

/**
 * 检查是否为样式文件
 */
export function isStyleFile(filePath: string): boolean {
  const ext = getExtname(filePath).toLowerCase()
  return ['.css', '.scss', '.sass', '.less', '.styl'].includes(ext)
}

/**
 * 获取样式文件扩展名
 */
export function getStyleFileExtension(filePath: string): StyleFileExtension | null {
  const ext = getExtname(filePath).toLowerCase()
  if (['.css', '.scss', '.sass', '.less', '.styl'].includes(ext)) {
    return ext as StyleFileExtension
  }
  return null
}

/**
 * 根据文件扩展名获取解析器类型
 */
export function getParserType(filePath: string): ParserType {
  const ext = getExtname(filePath).toLowerCase()

  switch (ext) {
    case '.scss':
    case '.sass':
      return 'scss'
    case '.less':
      return 'less'
    case '.styl':
      return 'stylus'
    default:
      return 'css'
  }
}

/**
 * 检查路径是否包含指定目录
 */
export function pathIncludes(filePath: string, dir: string): boolean {
  return normalizePath(filePath).includes(normalizePath(dir))
}

/**
 * 检查路径是否匹配模式
 */
export function pathMatches(filePath: string, pattern: string | RegExp): boolean {
  const normalizedPath = normalizePath(filePath)

  if (typeof pattern === 'string') {
    return normalizedPath.includes(pattern)
  }

  if (pattern instanceof RegExp) {
    return pattern.test(normalizedPath)
  }

  return false
}

/**
 * 从路径中提取页面标识
 */
export function extractPageId(filePath: string): string | null {
  const normalizedPath = normalizePath(filePath)

  // 检查页面目录结构
  const pageMatch = normalizedPath.match(/\/src\/pages\/([^/]+)\//)
  if (pageMatch) {
    return pageMatch[1] || null
  }

  // 检查其他可能的页面标识
  const patterns = ['website', 'xh-h5', 'mobile', 'desktop', 'h5']
  for (const pattern of patterns) {
    if (normalizedPath.includes(pattern)) {
      return pattern
    }
  }

  return null
}

/**
 * 从路径中提取子项目标识
 */
export function extractSubProjectId(
  filePath: string,
  subProjectRootDirs: string[] = []
): string | null {
  const normalizedPath = normalizePath(filePath)

  // 检查子项目根目录结构
  for (const rootDir of subProjectRootDirs) {
    const pattern = new RegExp(`/${rootDir}/([^/]+)/`)
    const match = normalizedPath.match(pattern)
    if (match) {
      return match[1] || null
    }
  }

  // 回退到页面标识提取
  return extractPageId(filePath)
}

/**
 * 检查是否为共享组件
 */
export function isSharedComponent(filePath: string): boolean {
  const normalizedPath = normalizePath(filePath)
  const sharedDirs = [
    '/src/components/',
    '/src/assets/',
    '/src/utils/',
    '/src/directives/',
    '/src/composables/',
    '/src/plugins/'
  ]

  return sharedDirs.some((dir) => normalizedPath.includes(dir))
}

/**
 * 检查是否为页面组件
 */
export function isPageComponent(filePath: string): boolean {
  return pathIncludes(filePath, '/src/pages/')
}

/**
 * 检查是否为样式文件
 */
export function isStyleFileByPath(filePath: string): boolean {
  return isStyleFile(filePath)
}

/**
 * 从URL参数中提取导入者信息
 */
export function extractImporterFromUrl(filePath: string): string | null {
  if (!filePath.includes('?')) {
    return null
  }

  try {
    const urlParams = new URLSearchParams(filePath.split('?')[1])
    return urlParams.get('importer') || null
  } catch {
    return null
  }
}

/**
 * 生成文件哈希
 */
export function generateFileHash(content: string): string {
  let hash = 0
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i)
    hash = (hash << 5) - hash + char
    hash = hash & hash // Convert to 32-bit integer
  }
  return Math.abs(hash).toString(36)
}

/**
 * 检查路径是否为绝对路径
 */
export function isAbsolutePath(filePath: string): boolean {
  return filePath.startsWith('/') || /^[A-Z]:/i.test(filePath)
}

/**
 * 将绝对路径转换为相对路径
 */
export function toRelativePath(filePath: string, basePath: string = ''): string {
  if (!isAbsolutePath(filePath)) {
    return filePath
  }

  try {
    // 移除开头的斜杠，然后与基础路径连接
    const relativePart = filePath.startsWith('/') ? filePath.slice(1) : filePath
    return basePath ? `${basePath}/${relativePart}` : relativePart
  } catch {
    return filePath
  }
}

/**
 * 路径比较函数
 */
export function comparePaths(path1: string, path2: string): number {
  const normalized1 = normalizePath(path1)
  const normalized2 = normalizePath(path2)

  if (normalized1 < normalized2) return -1
  if (normalized1 > normalized2) return 1
  return 0
}

/**
 * 路径深度计算
 */
export function getPathDepth(filePath: string): number {
  return normalizePath(filePath).split('/').length - 1
}

/**
 * 获取相对路径深度
 */
export function getRelativeDepth(fromPath: string, toPath: string): number {
  const fromDir = normalizePath(getDirname(fromPath))
  const toDir = normalizePath(getDirname(toPath))

  if (fromDir === toDir) return 0

  const fromParts = fromDir.split('/').filter(Boolean)
  const toParts = toDir.split('/').filter(Boolean)

  let i = 0
  while (i < fromParts.length && i < toParts.length && fromParts[i] === toParts[i]) i++

  // 计算从 fromPath 到 toPath 的相对深度
  // 如果 toPath 在 fromPath 的更深层级，返回正数
  // 如果 toPath 在 fromPath 的更浅层级，返回负数
  return toParts.length - fromParts.length
}
