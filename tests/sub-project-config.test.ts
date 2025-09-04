import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { detectSubProjectConfigs, loadSubProjectConfigs } from '../src/config/loader'
import { multiPostcssPlugin } from '../src/index'
import { extractSubProjectId } from '../src/utils/path'

describe('子项目配置功能', () => {
  let tempDir: string

  beforeEach(() => {
    // 创建临时目录
    tempDir = join(tmpdir(), `vite-plugin-multi-postcss-test-${Date.now()}`)
    mkdirSync(tempDir, { recursive: true })
  })

  afterEach(() => {
    // 清理临时目录
    rmSync(tempDir, { recursive: true, force: true })
  })

  describe('extractSubProjectId', () => {
    it('应该从路径中提取子项目标识', () => {
      const subProjectRootDirs = ['src/pages', 'src/apps']

      expect(
        extractSubProjectId('/src/pages/website/components/Button.vue', subProjectRootDirs)
      ).toBe('website')

      expect(
        extractSubProjectId('/src/pages/mobile/components/Button.vue', subProjectRootDirs)
      ).toBe('mobile')

      expect(extractSubProjectId('/src/apps/admin/components/Button.vue', subProjectRootDirs)).toBe(
        'admin'
      )
    })

    it('应该在没有匹配时返回 null', () => {
      const subProjectRootDirs = ['src/pages']

      expect(extractSubProjectId('/src/components/Button.vue', subProjectRootDirs)).toBeNull()
    })
  })

  describe('detectSubProjectConfigs', () => {
    it('应该检测到子项目配置文件', async () => {
      // 创建测试目录结构
      const websiteDir = join(tempDir, 'src', 'pages', 'website')
      const mobileDir = join(tempDir, 'src', 'pages', 'mobile')

      mkdirSync(websiteDir, { recursive: true })
      mkdirSync(mobileDir, { recursive: true })

      // 创建配置文件
      writeFileSync(
        join(websiteDir, 'postcss.config.js'),
        `
        module.exports = {
          plugins: []
        }
      `
      )

      writeFileSync(
        join(mobileDir, 'postcss.config.js'),
        `
        module.exports = {
          plugins: []
        }
      `
      )

      // 检测配置
      const subProjects = await detectSubProjectConfigs(tempDir)

      expect(subProjects).toHaveLength(2)
      expect(subProjects.map((p) => p.name)).toContain('website')
      expect(subProjects.map((p) => p.name)).toContain('mobile')
    })

    it('应该在没有配置文件时返回空数组', async () => {
      // 创建没有配置文件的目录结构
      const websiteDir = join(tempDir, 'src', 'pages', 'website')
      mkdirSync(websiteDir, { recursive: true })

      const subProjects = await detectSubProjectConfigs(tempDir)

      expect(subProjects).toHaveLength(0)
    })
  })

  describe('loadSubProjectConfigs', () => {
    it('应该加载子项目配置', async () => {
      // 创建测试目录结构
      const websiteDir = join(tempDir, 'src', 'pages', 'website')
      mkdirSync(websiteDir, { recursive: true })

      // 创建配置文件
      writeFileSync(
        join(websiteDir, 'postcss.config.js'),
        `
        module.exports = {
          plugins: []
        }
      `
      )

      const subProjects = [
        {
          name: 'website',
          rootDir: websiteDir,
          configPath: join(websiteDir, 'postcss.config.js'),
          enabled: true
        }
      ]

      const configs = await loadSubProjectConfigs(subProjects)

      expect(configs).toHaveProperty('website')
      expect(configs.website.name).toBe('website')
      expect(configs.website.plugins).toBeDefined()
    })
  })

  describe('multiPostcssPlugin', () => {
    it('应该支持自动检测子项目配置', () => {
      const plugin = multiPostcssPlugin({
        autoDetectSubProjects: true,
        subProjectRootDirs: ['src/pages'],
        verbose: false
      })

      expect(plugin).toBeDefined()
      expect(plugin.name).toBe('vite-plugin-multi-postcss')
    })

    it('应该支持手动配置和自动检测混合模式', () => {
      const plugin = multiPostcssPlugin({
        configs: {
          shared: {
            plugins: [],
            name: 'shared'
          }
        },
        autoDetectSubProjects: true,
        subProjectRootDirs: ['src/pages'],
        verbose: false
      })

      expect(plugin).toBeDefined()
    })
  })
})
