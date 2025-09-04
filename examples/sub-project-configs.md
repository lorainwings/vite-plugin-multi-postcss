# 子项目 PostCSS 配置示例

本示例展示如何在 Vite 多页面项目中使用独立的 PostCSS 配置文件。

## 项目结构

```
my-vite-project/
├── src/
│   ├── pages/
│   │   ├── website/
│   │   │   ├── postcss.config.js    # 网站端 PostCSS 配置
│   │   │   ├── components/
│   │   │   └── styles/
│   │   └── mobile/
│   │       ├── postcss.config.js    # 移动端 PostCSS 配置
│   │       ├── components/
│   │       └── styles/
│   └── components/                  # 共享组件
├── vite.config.js
└── package.json
```

## 配置文件示例

### 网站端配置 (src/pages/website/postcss.config.js)

```javascript
module.exports = {
  plugins: [
    require('autoprefixer'),
    require('postcss-preset-env')({
      stage: 2,
      features: {
        'nesting-rules': true,
        'custom-properties': true
      }
    })
  ]
}
```

### 移动端配置 (src/pages/mobile/postcss.config.js)

```javascript
module.exports = {
  plugins: [
    require('autoprefixer'),
    require('postcss-px-to-viewport')({
      viewportWidth: 375,
      viewportHeight: 667,
      unitPrecision: 3,
      viewportUnit: 'vw',
      selectorBlackList: ['.ignore', '.hairlines'],
      minPixelValue: 1,
      mediaQuery: false
    })
  ]
}
```

## Vite 配置

```javascript
import { defineConfig } from 'vite'
import { multiPostcssPlugin } from 'vite-plugin-multi-postcss'

export default defineConfig({
  plugins: [
    multiPostcssPlugin({
      // 启用自动检测子项目配置
      autoDetectSubProjects: true,

      // 指定子项目根目录
      subProjectRootDirs: ['src/pages'],

      // 指定配置文件名称模式
      subProjectConfigPatterns: [
        'postcss.config.js',
        'postcss.config.mjs',
        'postcss.config.cjs',
        'postcss.config.ts'
      ],

      // 启用详细日志
      verbose: true
    })
  ]
})
```

## 使用方式

### 1. 自动检测模式（推荐）

插件会自动扫描 `src/pages` 目录下的子项目，并加载每个子项目根目录下的 `postcss.config.js` 文件。

```javascript
// vite.config.js
export default defineConfig({
  plugins: [
    multiPostcssPlugin({
      autoDetectSubProjects: true,
      subProjectRootDirs: ['src/pages'],
      verbose: true
    })
  ]
})
```

### 2. 手动配置模式

如果需要更精确的控制，可以手动指定子项目配置：

```javascript
// vite.config.js
export default defineConfig({
  plugins: [
    multiPostcssPlugin({
      configs: {
        website: './src/pages/website/postcss.config.js',
        mobile: './src/pages/mobile/postcss.config.js'
      },
      autoDetectSubProjects: false
    })
  ]
})
```

### 3. 混合模式

可以同时使用手动配置和自动检测：

```javascript
// vite.config.js
export default defineConfig({
  plugins: [
    multiPostcssPlugin({
      // 手动配置
      configs: {
        shared: {
          plugins: [require('autoprefixer')],
          name: 'shared'
        }
      },

      // 自动检测子项目配置
      autoDetectSubProjects: true,
      subProjectRootDirs: ['src/pages']
    })
  ]
})
```

## 配置匹配规则

插件会根据文件路径自动匹配对应的 PostCSS 配置：

1. **子项目匹配**：优先根据文件路径中的子项目目录匹配配置
   - `src/pages/website/components/Button.vue` → 使用 `website` 配置
   - `src/pages/mobile/components/Button.vue` → 使用 `mobile` 配置

2. **共享组件匹配**：共享组件根据导入者上下文确定配置
   - `src/components/Button.vue` 被 `website` 页面导入 → 使用 `website` 配置
   - `src/components/Button.vue` 被 `mobile` 页面导入 → 使用 `mobile` 配置

3. **回退匹配**：如果没有找到匹配的配置，使用第一个可用的配置

## 支持的配置文件格式

- `postcss.config.js` - JavaScript 配置文件
- `postcss.config.mjs` - ES 模块配置文件
- `postcss.config.cjs` - CommonJS 配置文件
- `postcss.config.ts` - TypeScript 配置文件

## 注意事项

1. 子项目配置文件必须导出 PostCSS 配置对象
2. 配置文件中的 `plugins` 数组是必需的
3. 插件会自动验证配置文件的格式
4. 如果配置文件加载失败，会输出警告信息但不会中断构建
5. 建议在开发时启用 `verbose: true` 来查看配置加载情况
