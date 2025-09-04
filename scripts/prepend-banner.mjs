import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

const distDir = join(process.cwd(), 'dist')

const banner = `/*!\n  * Author: HuiHaoHealth FE Team\n  * Version: ${pkg.version}\n  * Date: ${new Date().toLocaleString()}\n  * Description: A powerful Vite plugin for multi-page PostCSS configuration with intelligent context detection\n  */\n`

function walk(dir) {
  const entries = readdirSync(dir)
  for (const name of entries) {
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) {
      walk(full)
    } else if (st.isFile() && (extname(full) === '.js' || extname(full) === '.cjs')) {
      const content = readFileSync(full, 'utf8')
      if (!content.startsWith('/*!')) {
        writeFileSync(full, banner + content, 'utf8')
      }
    }
  }
}

try {
  walk(distDir)
  console.log('[banner] prepended to dist outputs')
} catch (e) {
  console.error('[banner] failed:', e)
  process.exitCode = 1
}
