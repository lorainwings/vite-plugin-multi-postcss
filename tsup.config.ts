import { defineConfig } from 'tsup'
import pkg from './package.json' assert { type: 'json' }

const external = [
  ...Object.keys(pkg.peerDependencies || {}),
  '@rollup/pluginutils',
  'postcss',
  'postcss-scss',
  'postcss-load-config'
]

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
  noExternal: [],
  outExtension(ctx) {
    return { js: ctx.format === 'cjs' ? '.cjs' : '.js' }
  }
})
