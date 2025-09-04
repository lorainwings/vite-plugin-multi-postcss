import { defineConfig } from 'tsup'
import pkg from './package.json' assert { type: 'json' }

const external = Object.keys(pkg.peerDependencies || {})

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  minify: false,
  splitting: false,
  treeshake: true,
  target: 'node18',
  outDir: 'dist',
  external,
  banner: {
    js: `/*!\n  * Author: HuiHaoHealth FE Team\n  * Version: ${pkg.version}\n  * Date: ${new Date().toLocaleString()}\n  * Description: A powerful Vite plugin for multi-page PostCSS configuration with intelligent context detection\n  */`
  },
  outExtension(ctx) {
    return { js: ctx.format === 'cjs' ? '.cjs' : '.js' }
  }
})
