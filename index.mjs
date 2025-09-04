import path from 'node:path'
import { createFilter } from '@rollup/pluginutils'
import postcss from 'postcss'
import postcssScss from 'postcss-scss'

/**
 * Vite plugin for multi-page PostCSS configuration
 * @param {object} options - Plugin options
 * @param {object} options.configs - PostCSS configurations for different pages
 * @param {Array} options.include - Files to include (default: CSS, SCSS, SASS, LESS files)
 * @param {Array} options.exclude - Files to exclude
 * @param {boolean} options.verbose - Enable verbose logging
 * @returns {object} Vite plugin object
 */
export function multiPostcssPlugin(options = {}) {
  const {
    configs = {},
    include = ['**/*.css', '**/*.scss', '**/*.sass', '**/*.less'],
    exclude = ['node_modules/**'],
    verbose = false
  } = options

  const filter = createFilter(include, exclude)

  // 验证配置
  validateConfigs(configs)

  // 存储模块依赖关系，用于上下文检测
  const moduleContext = new Map()

  return {
    name: 'vite-plugin-multi-postcss',
    enforce: 'pre',

    // 在模块解析时记录依赖关系
    resolveId(id, importer) {
      if (
        importer
        && (id.includes('/src/components/')
          || id.includes('/src/assets/')
          || id.includes('/src/utils/')
          || id.includes('/src/directives/'))
      ) {
        moduleContext.set(id, importer)
      }
      return null
    },

    async transform(code, id) {
      if (!filter(id))
        return null

      // 根据文件路径确定使用哪个配置
      const config = getConfigForFile(id, configs, moduleContext)
      if (!config || !config.plugins || config.plugins.length === 0) {
        if (verbose) {
          console.warn(`[multi-postcss] No config found for ${id}`)
        }
        return null
      }

      if (verbose) {
        console.warn(`[multi-postcss] Processing ${id} with config:`, config.name || 'unnamed')
      }

      try {
        // 根据文件扩展名选择合适的解析器
        const isScss = id.includes('.scss') || id.includes('.sass')

        // 对于 SCSS 文件，我们需要先解析 SCSS 语法，然后应用 PostCSS 插件
        const processedCode = code
        let parser

        if (isScss) {
          // 使用 postcss-scss 解析器来解析 SCSS 语法
          parser = postcssScss
        }

        const result = await postcss(config.plugins).process(processedCode, {
          from: id,
          to: id,
          map: { inline: false },
          parser
        })

        return {
          code: result.css,
          map: result.map
        }
      }
      catch (error) {
        console.error(`[multi-postcss] PostCSS processing error for ${id}:`, error)
        console.error(`[multi-postcss] Error details:`, error.message)
        console.error(`[multi-postcss] File content preview:`, `${code.substring(0, 200)}...`)
        throw error
      }
    },

    // 支持 CSS 模块
    async load(id) {
      if (!filter(id))
        return null

      const config = getConfigForFile(id, configs, moduleContext)
      if (!config || !config.plugins || config.plugins.length === 0) {
        return null
      }

      // 这里可以添加 CSS 模块的特殊处理逻辑
      return null
    }
  }
}

/**
 * 根据文件路径确定使用哪个 PostCSS 配置
 * @param {string} filePath - 文件路径
 * @param {object} configs - 配置对象
 * @param {Map} moduleContext - 模块上下文映射
 * @returns {object | null} 匹配的配置
 */
function getConfigForFile(filePath, configs, moduleContext = new Map()) {
  // 将路径转换为相对路径，便于匹配
  const normalizedPath = path.normalize(filePath)

  // 特殊处理：如果是共享资源（组件、样式等），需要根据上下文判断
  if (
    normalizedPath.includes('/src/components/')
    || normalizedPath.includes('/src/assets/')
    || normalizedPath.includes('/src/utils/')
    || normalizedPath.includes('/src/directives/')
  ) {
    return getConfigForSharedComponent(filePath, configs, moduleContext)
  }

  // 特殊处理：如果是页面目录下的组件，直接根据页面目录匹配
  if (normalizedPath.includes('/src/pages/')) {
    return getConfigForPageComponent(filePath, configs)
  }

  // 特殊处理：如果是独立的样式文件，根据其所在目录确定配置
  if (normalizedPath.includes('.scss') || normalizedPath.includes('.sass') || normalizedPath.includes('.css')) {
    return getConfigForStyleFile(filePath, configs)
  }

  // 遍历所有配置，找到匹配的
  for (const [key, config] of Object.entries(configs)) {
    if (config.patterns && Array.isArray(config.patterns)) {
      // 如果配置中有 patterns 数组，检查文件是否匹配任一模式
      for (const pattern of config.patterns) {
        if (matchPattern(normalizedPath, pattern)) {
          return config
        }
      }
    }
    else if (config.pattern) {
      // 如果配置中有单个 pattern
      if (matchPattern(normalizedPath, config.pattern)) {
        return config
      }
    }
    else {
      // 如果没有指定 pattern，使用配置键名作为默认匹配
      if (normalizedPath.includes(key)) {
        return config
      }
    }
  }

  return null
}

/**
 * 为共享组件确定配置
 * @param {string} filePath - 文件路径
 * @param {object} configs - 配置对象
 * @param {Map} moduleContext - 模块上下文映射
 * @returns {object | null} 匹配的配置
 */
function getConfigForSharedComponent(filePath, configs, moduleContext = new Map()) {
  const normalizedPath = path.normalize(filePath)

  // 首先尝试从模块上下文中获取引用者信息
  const importer = moduleContext.get(filePath)
  if (importer) {
    if (importer.includes('website')) {
      return configs.website || configs.desktop || Object.values(configs)[0]
    }
    else if (importer.includes('xh-h5')) {
      return configs['xh-h5'] || configs.mobile || Object.values(configs)[0]
    }
  }

  // 从文件路径中提取可能的页面上下文信息
  // 例如：/Users/lorain/Coding/Huihao/ha-youyou-h5/src/components/EchartsCom/EcBloodBmi/editingAndAdd.vue?vue&type=style&index=0&scoped=a171d196&lang.scss

  // 检查 URL 参数中是否包含页面信息
  if (filePath.includes('?')) {
    const urlParams = new URLSearchParams(filePath.split('?')[1])
    const urlImporter = urlParams.get('importer')

    if (urlImporter) {
      // 如果 importer 参数存在，根据 importer 路径判断
      if (urlImporter.includes('website')) {
        return configs.website || configs.desktop || Object.values(configs)[0]
      }
      else if (urlImporter.includes('xh-h5')) {
        return configs['xh-h5'] || configs.mobile || Object.values(configs)[0]
      }
    }
  }

  // 检查文件路径中是否包含页面标识
  if (normalizedPath.includes('website')) {
    return configs.website || configs.desktop || Object.values(configs)[0]
  }
  else if (normalizedPath.includes('xh-h5')) {
    return configs['xh-h5'] || configs.mobile || Object.values(configs)[0]
  }

  // 检查组件名称或路径特征来判断
  // 例如：如果组件名称包含 'mobile' 或 'h5' 相关词汇，使用移动端配置
  if (normalizedPath.includes('mobile') || normalizedPath.includes('h5') || normalizedPath.includes('xh')) {
    return configs['xh-h5'] || configs.mobile || Object.values(configs)[0]
  }

  // 检查是否有桌面端相关的关键词
  if (normalizedPath.includes('desktop') || normalizedPath.includes('web')) {
    return configs.website || configs.desktop || Object.values(configs)[0]
  }

  // 默认使用移动端配置（因为项目中移动端页面较多）
  return configs['xh-h5'] || configs.mobile || Object.values(configs)[0] || null
}

/**
 * 为页面目录下的组件确定配置
 * @param {string} filePath - 文件路径
 * @param {object} configs - 配置对象
 * @returns {object | null} 匹配的配置
 */
function getConfigForPageComponent(filePath, configs) {
  const normalizedPath = path.normalize(filePath)

  // 从路径中提取页面目录信息
  // 例如：/src/pages/xh-h5/components/... -> xh-h5
  // 例如：/src/pages/website/components/... -> website

  if (normalizedPath.includes('/src/pages/xh-h5/')) {
    return configs['xh-h5'] || configs.mobile || Object.values(configs)[0]
  }

  if (normalizedPath.includes('/src/pages/website/')) {
    return configs.website || configs.desktop || Object.values(configs)[0]
  }

  // 如果无法确定页面类型，使用默认配置
  return configs['xh-h5'] || configs.mobile || Object.values(configs)[0] || null
}

/**
 * 为独立的样式文件确定配置
 * @param {string} filePath - 文件路径
 * @param {object} configs - 配置对象
 * @returns {object | null} 匹配的配置
 */
function getConfigForStyleFile(filePath, configs) {
  const normalizedPath = path.normalize(filePath)

  // 从路径中提取页面目录信息
  // 例如：/src/pages/xh-h5/components/week-fold-calendar/index.scss -> xh-h5
  // 例如：/src/pages/website/components/Footer/style.scss -> website

  if (normalizedPath.includes('/src/pages/xh-h5/')) {
    return configs['xh-h5'] || configs.mobile || Object.values(configs)[0]
  }

  if (normalizedPath.includes('/src/pages/website/')) {
    return configs.website || configs.desktop || Object.values(configs)[0]
  }

  // 如果无法确定页面类型，使用默认配置
  return configs['xh-h5'] || configs.mobile || Object.values(configs)[0] || null
}

/**
 * 检查文件路径是否匹配模式
 * @param {string} filePath - 文件路径
 * @param {string|RegExp} pattern - 匹配模式
 * @returns {boolean} 是否匹配
 */
function matchPattern(filePath, pattern) {
  if (typeof pattern === 'string') {
    // 字符串模式：检查路径是否包含该字符串
    return filePath.includes(pattern)
  }
  else if (pattern instanceof RegExp) {
    // 正则表达式模式
    return pattern.test(filePath)
  }
  return false
}

/**
 * 验证配置对象
 * @param {object} configs - 配置对象
 */
function validateConfigs(configs) {
  if (!configs || typeof configs !== 'object') {
    throw new Error('[multi-postcss] configs must be an object')
  }

  for (const [key, config] of Object.entries(configs)) {
    if (!config || typeof config !== 'object') {
      throw new Error(`[multi-postcss] Config "${key}" must be an object`)
    }

    if (!config.plugins || !Array.isArray(config.plugins)) {
      throw new Error(`[multi-postcss] Config "${key}" must have a plugins array`)
    }

    // 检查是否有匹配模式
    if (!config.pattern && !config.patterns && !key) {
      console.warn(`[multi-postcss] Config "${key}" has no pattern specified, will use key name as pattern`)
    }
  }
}

export default multiPostcssPlugin
