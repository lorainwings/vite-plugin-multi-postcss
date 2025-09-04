# Vite Plugin Multi-PostCSS 基本使用示例

## 安装

```bash
npm install vite-plugin-multi-postcss
# 或
yarn add vite-plugin-multi-postcss
# 或
pnpm add vite-plugin-multi-postcss
```

## 基本配置

### 1. 自动检测子项目配置（推荐）

```javascript
// vite.config.js
import { defineConfig } from 'vite'
import { multiPostcssPlugin } from 'vite-plugin-multi-postcss'

export default defineConfig({
  plugins: [
    multiPostcssPlugin({
      // 启用自动检测子项目配置
      autoDetectSubProjects: true,

      // 指定子项目根目录
      subProjectRootDirs: ['src/pages'],

      // 启用详细日志
      verbose: true
    })
  ]
})
```

### 2. 手动配置

```javascript
// vite.config.js
import { defineConfig } from 'vite'
import { multiPostcssPlugin } from 'vite-plugin-multi-postcss'
import autoprefixer from 'autoprefixer'
import postcssPresetEnv from 'postcss-preset-env'

export default defineConfig({
  plugins: [
    multiPostcssPlugin({
      configs: {
        website: {
          plugins: [
            autoprefixer(),
            postcssPresetEnv({
              stage: 2,
              features: {
                'nesting-rules': true,
                'custom-properties': true
              }
            })
          ],
          name: 'website'
        },
        mobile: {
          plugins: [
            autoprefixer(),
            require('postcss-px-to-viewport')({
              viewportWidth: 375,
              viewportHeight: 667,
              unitPrecision: 3,
              viewportUnit: 'vw'
            })
          ],
          name: 'mobile'
        }
      }
    })
  ]
})
```

### 3. 混合模式

```javascript
// vite.config.js
import { defineConfig } from 'vite'
import { multiPostcssPlugin } from 'vite-plugin-multi-postcss'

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

## 项目结构示例

```
my-vite-project/
├── src/
│   ├── pages/
│   │   ├── website/
│   │   │   ├── postcss.config.js    # 网站端配置
│   │   │   ├── components/
│   │   │   │   └── Header.vue
│   │   │   └── styles/
│   │   │       └── main.scss
│   │   └── mobile/
│   │       ├── postcss.config.js    # 移动端配置
│   │       ├── components/
│   │       │   └── Header.vue
│   │       └── styles/
│   │           └── main.scss
│   └── components/                  # 共享组件
│       └── Button.vue
├── vite.config.js
└── package.json
```

## 子项目配置文件示例

### 网站端配置

```javascript
// src/pages/website/postcss.config.js
module.exports = {
  plugins: [
    require('autoprefixer'),
    require('postcss-preset-env')({
      stage: 2,
      features: {
        'nesting-rules': true,
        'custom-properties': true,
        'custom-media-queries': true
      }
    }),
    require('cssnano')({
      preset: 'default'
    })
  ]
}
```

### 移动端配置

```javascript
// src/pages/mobile/postcss.config.js
module.exports = {
  plugins: [
    require('autoprefixer'),
    require('postcss-px-to-viewport')({
      viewportWidth: 375,
      viewportHeight: 667,
      unitPrecision: 3,
      viewportUnit: 'vw',
      selectorBlackList: ['.ignore'],
      minPixelValue: 1,
      mediaQuery: false
    }),
    require('postcss-preset-env')({
      stage: 2,
      features: {
        'nesting-rules': true
      }
    })
  ]
}
```

## 配置选项

| 选项                       | 类型                            | 默认值                                                                                   | 描述                        |
| -------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------- |
| `configs`                  | `Record<string, PostCSSConfig>` | `{}`                                                                                     | 手动配置的 PostCSS 配置对象 |
| `autoDetectSubProjects`    | `boolean`                       | `true`                                                                                   | 是否自动检测子项目配置      |
| `subProjectRootDirs`       | `string[]`                      | `['src/pages', 'src/apps', 'packages', 'apps', 'projects']`                              | 子项目根目录                |
| `subProjectConfigPatterns` | `string[]`                      | `['postcss.config.js', 'postcss.config.mjs', 'postcss.config.cjs', 'postcss.config.ts']` | 子项目配置文件名称模式      |
| `include`                  | `FilterPattern`                 | `['**/*.css', '**/*.scss', '**/*.sass', '**/*.less']`                                    | 包含的文件模式              |
| `exclude`                  | `FilterPattern`                 | `['node_modules/**']`                                                                    | 排除的文件模式              |
| `verbose`                  | `boolean`                       | `false`                                                                                  | 是否启用详细日志            |
| `cache`                    | `boolean`                       | `true`                                                                                   | 是否启用缓存                |
| `cacheDir`                 | `string`                        | `'.vite-plugin-multi-postcss-cache'`                                                     | 缓存目录                    |
| `hmr`                      | `boolean`                       | `true`                                                                                   | 是否启用热更新              |

## 智能匹配机制

插件会根据以下优先级选择 PostCSS 配置：

1. **子项目匹配**: 根据文件路径中的子项目目录匹配
2. **模式匹配**: 根据配置中的 `pattern` 或 `patterns` 匹配
3. **键名匹配**: 根据配置键名匹配
4. **上下文匹配**: 共享组件根据导入者上下文匹配
5. **回退匹配**: 使用第一个启用的配置

## 注意事项

1. 子项目配置文件必须使用标准的 PostCSS 配置格式
2. 共享组件会根据导入者自动选择对应的配置
3. 插件支持热更新，修改配置文件后会自动重新加载
4. 建议在生产环境中禁用 `verbose` 选项以提高性能
