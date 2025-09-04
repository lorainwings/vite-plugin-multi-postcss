<div align="center">

# vite-plugin-multi-postcss

[![npm version](https://img.shields.io/npm/v/vite-plugin-multi-postcss.svg?style=flat-square)](https://www.npmjs.com/package/vite-plugin-multi-postcss)
[![npm downloads](https://img.shields.io/npm/dm/vite-plugin-multi-postcss.svg?style=flat-square)](https://www.npmjs.com/package/vite-plugin-multi-postcss)
[![Build Status](https://img.shields.io/github/workflow/status/yourusername/vite-plugin-multi-postcss/CI?style=flat-square)](https://github.com/yourusername/vite-plugin-multi-postcss/actions)
[![Coverage Status](https://img.shields.io/codecov/c/github/yourusername/vite-plugin-multi-postcss?style=flat-square)](https://codecov.io/gh/yourusername/vite-plugin-multi-postcss)
[![License](https://img.shields.io/npm/l/vite-plugin-multi-postcss.svg?style=flat-square)](https://github.com/yourusername/vite-plugin-multi-postcss/blob/main/LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg?style=flat-square)](https://www.typescriptlang.org/)

**A powerful Vite plugin for multi-page PostCSS configuration with intelligent context detection**

[Features](#features) • [Installation](#installation) • [Usage](#usage) • [API](#api) • [Examples](#examples) • [Contributing](#contributing)

</div>

## 🚀 Features

- **🎯 Intelligent Context Detection**: Automatically determines the correct PostCSS configuration based on file context and import relationships
- **📁 Multi-Page Support**: Seamlessly handle different PostCSS configurations for different pages/applications
- **⚡ Performance Optimized**: Built-in caching and HMR support for fast development
- **🔧 Flexible Configuration**: Support for multiple configuration formats (inline, file-based, function-based)
- **🎨 Style File Support**: Works with CSS, SCSS, SASS, LESS, and Stylus files
- **🔄 Hot Module Replacement**: Full HMR support for style changes
- **📦 TypeScript Ready**: Full TypeScript support with comprehensive type definitions
- **🧪 Well Tested**: 90%+ test coverage with comprehensive test suite
- **📚 Extensive Documentation**: Detailed API documentation and examples
- **🔍 Modern Linting**: ESLint 9 with flat config and advanced TypeScript rules

## 📦 Installation

```bash
npm install vite-plugin-multi-postcss --save-dev
# or
yarn add vite-plugin-multi-postcss --dev
# or
pnpm add vite-plugin-multi-postcss --save-dev
```

## 🎯 Quick Start

```typescript
import { defineConfig } from 'vite'
import { multiPostcssPlugin } from 'vite-plugin-multi-postcss'

export default defineConfig({
  plugins: [
    multiPostcssPlugin({
      configs: {
        'website': {
          plugins: [
            require('autoprefixer'),
            require('postcss-preset-env')
          ],
          name: 'website'
        },
        'xh-h5': {
          plugins: [
            require('autoprefixer'),
            require('postcss-px-to-viewport')
          ],
          name: 'mobile'
        }
      }
    })
  ]
})
```

## 🛠️ Development Tools

This project uses modern development tools and follows best practices:

### Code Quality

- **ESLint 9**: Latest flat config with advanced TypeScript rules
- **Prettier**: Code formatting with smart overrides
- **TypeScript**: Strict type checking and modern language features

### Testing & Building

- **Vitest**: Fast unit testing with 90%+ coverage
- **tsup**: Modern TypeScript bundler
- **tsc**: TypeScript compiler for type checking

### Git Hooks

- **Husky**: Git hooks for code quality
- **Commitlint**: Conventional commit message validation
- **Pre-commit**: Automatic linting and testing before commits

### CI/CD

- **GitHub Actions**: Automated testing and deployment
- **Codecov**: Coverage reporting
- **Automated releases**: Version management with bumpp

## 📖 Usage

### Basic Configuration

```typescript
import { multiPostcssPlugin } from 'vite-plugin-multi-postcss'

export default defineConfig({
  plugins: [
    multiPostcssPlugin({
      configs: {
        // Desktop/Website configuration
        'website': {
          plugins: [
            require('autoprefixer'),
            require('postcss-preset-env')
          ],
          name: 'website',
          pattern: 'website'
        },

        // Mobile/H5 configuration
        'xh-h5': {
          plugins: [
            require('autoprefixer'),
            require('postcss-px-to-viewport')({
              viewportWidth: 375,
              viewportHeight: 667
            })
          ],
          name: 'mobile',
          pattern: 'xh-h5'
        }
      }
    })
  ]
})
```

### Advanced Configuration

```typescript
import { multiPostcssPlugin } from 'vite-plugin-multi-postcss'

export default defineConfig({
  plugins: [
    multiPostcssPlugin({
      configs: {
        website: {
          plugins: [
            require('autoprefixer'),
            require('postcss-preset-env')
          ],
          name: 'website',
          patterns: ['website', 'desktop', 'web'],
          enabled: true,
          options: {
            from: undefined,
            to: undefined,
            map: { inline: false }
          }
        },
        mobile: {
          plugins: [
            require('autoprefixer'),
            require('postcss-px-to-viewport')
          ],
          name: 'mobile',
          patterns: ['xh-h5', 'mobile', 'h5'],
          enabled: true
        }
      },
      include: ['**/*.css', '**/*.scss', '**/*.sass', '**/*.less'],
      exclude: ['node_modules/**', 'dist/**'],
      verbose: true,
      cache: true,
      cacheDir: '.vite-plugin-multi-postcss-cache',
      hmr: true
    })
  ]
})
```

### File-Based Configuration

```typescript
import { multiPostcssPlugin } from 'vite-plugin-multi-postcss'

export default defineConfig({
  plugins: [
    multiPostcssPlugin({
      configs: {
        website: './postcss-website.config.js',
        mobile: './postcss-mobile.config.js'
      }
    })
  ]
})
```

## 🏗️ Project Structure

The plugin intelligently detects the correct configuration based on your project structure:

```
src/
├── pages/
│   ├── website/          # Uses 'website' config
│   │   ├── components/
│   │   └── styles/
│   └── xh-h5/           # Uses 'xh-h5' config
│       ├── components/
│       └── styles/
├── components/          # Shared components (context-aware)
├── assets/             # Shared assets (context-aware)
└── utils/              # Shared utilities (context-aware)
```

## 🎨 Context Detection

The plugin uses intelligent context detection to determine which configuration to use:

### 1. **Direct Pattern Matching**

Files matching specific patterns use the corresponding configuration:

```typescript
// This file will use the 'website' configuration
/src/aegp / website / components / Header.vue
```

### 2. **Import Context Detection**

Shared components inherit the configuration from their importing context:

```typescript
// Button.vue will use 'website' config when imported by website pages
// Button.vue will use 'xh-h5' config when imported by mobile pages
/src/cennoopt / Button.vue
```

### 3. **URL Parameter Detection**

Vue SFC style blocks with URL parameters are handled correctly:

```typescript
// Style block in Button.vue imported by website pages
/src/components/Button.vue?vue&type=style&importer=/src/pages/website/Home.vue
```

### 4. **Fallback Configuration**

If no specific configuration is found, the first enabled configuration is used as fallback.

## 📚 API Reference

### `multiPostcssPlugin(options)`

#### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `configs` | `Record<string, PostCSSConfig>` | `{}` | PostCSS configurations for different contexts |
| `include` | `FilterPattern` | `['**/*.css', '**/*.scss', '**/*.sass', '**/*.less']` | Files to include |
| `exclude` | `FilterPattern` | `['node_modules/**']` | Files to exclude |
| `verbose` | `boolean` | `false` | Enable verbose logging |
| `cache` | `boolean` | `true` | Enable caching |
| `cacheDir` | `string` | `'.vite-plugin-multi-postcss-cache'` | Cache directory |
| `hmr` | `boolean` | `true` | Enable hot module replacement |

#### PostCSSConfig

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `plugins` | `AcceptedPlugin[]` | `[]` | PostCSS plugins array |
| `name` | `string` | `undefined` | Configuration name |
| `pattern` | `string` | `undefined` | Single pattern to match |
| `patterns` | `(string \| RegExp)[]` | `undefined` | Multiple patterns to match |
| `enabled` | `boolean` | `true` | Whether this configuration is enabled |
| `options` | `ProcessOptions` | `undefined` | Custom PostCSS process options |

## 🔧 Examples

### Multi-Platform Project

```typescript
// vite.config.ts
import { defineConfig } from 'vite'
import { multiPostcssPlugin } from 'vite-plugin-multi-postcss'

export default defineConfig({
  plugins: [
    multiPostcssPlugin({
      configs: {
        // Desktop website
        'website': {
          plugins: [
            require('autoprefixer'),
            require('postcss-preset-env')({
              stage: 3,
              features: {
                'nesting-rules': true
              }
            })
          ],
          name: 'website',
          patterns: ['website', 'desktop']
        },

        // Mobile H5
        'xh-h5': {
          plugins: [
            require('autoprefixer'),
            require('postcss-px-to-viewport')({
              viewportWidth: 375,
              viewportHeight: 667,
              unitPrecision: 5,
              viewportUnit: 'vw',
              selectorBlackList: ['.ignore', '.hairlines'],
              minPixelValue: 1,
              mediaQuery: false
            })
          ],
          name: 'mobile',
          patterns: ['xh-h5', 'mobile', 'h5']
        },

        // Admin panel
        'admin': {
          plugins: [
            require('autoprefixer'),
            require('postcss-preset-env'),
            require('postcss-import')
          ],
          name: 'admin',
          patterns: ['admin', 'dashboard']
        }
      }
    })
  ]
})
```

### Monorepo Setup

```typescript
// vite.config.ts
import { defineConfig } from 'vite'
import { multiPostcssPlugin } from 'vite-plugin-multi-postcss'

export default defineConfig({
  plugins: [
    multiPostcssPlugin({
      configs: {
        // Main application
        app: {
          plugins: [
            require('autoprefixer'),
            require('postcss-preset-env')
          ],
          name: 'app',
          patterns: [/\/src\/app\//]
        },

        // Component library
        components: {
          plugins: [
            require('autoprefixer'),
            require('postcss-preset-env'),
            require('postcss-import')
          ],
          name: 'components',
          patterns: [/\/packages\/components\//]
        },

        // Documentation
        docs: {
          plugins: [
            require('autoprefixer'),
            require('postcss-preset-env'),
            require('postcss-import')
          ],
          name: 'docs',
          patterns: [/\/docs\//]
        }
      }
    })
  ]
})
```

### Custom Configuration Loader

```typescript
import { multiPostcssPlugin } from 'vite-plugin-multi-postcss'
import { AutoConfigLoader } from 'vite-plugin-multi-postcss/config'

const customLoader = new AutoConfigLoader()

export default defineConfig({
  plugins: [
    multiPostcssPlugin({
      configs: {
        website: './configs/postcss-website.js',
        mobile: './configs/postcss-mobile.js'
      },
      configLoader: customLoader
    })
  ]
})
```

## 🧪 Testing

The plugin includes comprehensive tests with 90%+ coverage:

```bash
# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:ui
```

## 🚀 Performance

- **Caching**: Built-in intelligent caching system reduces processing time
- **HMR**: Optimized hot module replacement for fast development
- **Lazy Loading**: Configurations are loaded only when needed
- **Memory Efficient**: Automatic cleanup of unused cache entries

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

### Development Setup

```bash
# Clone the repository
git clone https://github.com/yourusername/vite-plugin-multi-postcss.git

# Install dependencies
npm install

# Run tests
npm test

# Run linting
npm run lint

# Build the project
npm run build
```

## 📄 License

MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Vite](https://vitejs.dev/) - The amazing build tool
- [PostCSS](https://postcss.org/) - The powerful CSS processor
- [Rollup](https://rollupjs.org/) - The module bundler
- All contributors and users of this plugin

## 📞 Support

- 📖 [Documentation](https://github.com/yourusername/vite-plugin-multi-postcss#readme)
- 🐛 [Issue Tracker](https://github.com/yourusername/vite-plugin-multi-postcss/issues)
- 💬 [Discussions](https://github.com/yourusername/vite-plugin-multi-postcss/discussions)
- 📧 [Email Support](mailto:support@yourproject.com)

---

<div align="center">

**Made with ❤️ by the community**

[⭐ Star this project](https://github.com/yourusername/vite-plugin-multi-postcss) • [🐛 Report a bug](https://github.com/yourusername/vite-plugin-multi-postcss/issues) • [💡 Request a feature](https://github.com/yourusername/vite-plugin-multi-postcss/issues)

</div>
