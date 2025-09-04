import { defineConfig } from 'vite'
// eslint-disable-next-line antfu/no-import-dist
import { multiPostcssPlugin } from '../dist/index.js'

export default defineConfig({
  plugins: [
    multiPostcssPlugin({
      autoDetectSubProjects: true,
      subProjectRootDirs: ['src/pages'],
      verbose: true
    })
  ],
  server: {
    port: 3000
  }
})
