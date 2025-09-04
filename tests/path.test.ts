import { describe, expect, it } from 'vitest'
import {
  comparePaths,
  extractImporterFromUrl,
  extractPageId,
  generateFileHash,
  getBasename,
  getDirname,
  getExtname,
  getParserType,
  getPathDepth,
  getRelativeDepth,
  getStyleFileExtension,
  isAbsolutePath,
  isPageComponent,
  isSharedComponent,
  isStyleFile,
  isStyleFileByPath,
  joinPath,
  normalizePath,
  pathIncludes,
  pathMatches,
  resolvePath,
  toRelativePath
} from '../src/utils/path'

describe('path Utilities', () => {
  describe('normalizePath', () => {
    it('should normalize path separators', () => {
      expect(normalizePath('path/to/file')).toBe('path/to/file')
      expect(normalizePath('path\\to\\file')).toBe('path/to/file')
    })
  })

  describe('resolvePath', () => {
    it('should resolve paths', () => {
      expect(resolvePath('/base', 'relative')).toBe('/base/relative')
      expect(resolvePath('/base', '../relative')).toBe('/relative')
    })
  })

  describe('getDirname', () => {
    it('should get directory name', () => {
      expect(getDirname('/path/to/file.css')).toBe('/path/to')
      expect(getDirname('file.css')).toBe('.')
    })
  })

  describe('getBasename', () => {
    it('should get base name', () => {
      expect(getBasename('/path/to/file.css')).toBe('file.css')
      expect(getBasename('/path/to/file.css', '.css')).toBe('file')
    })
  })

  describe('getExtname', () => {
    it('should get extension', () => {
      expect(getExtname('file.css')).toBe('.css')
      expect(getExtname('file.scss')).toBe('.scss')
      expect(getExtname('file')).toBe('')
    })
  })

  describe('joinPath', () => {
    it('should join paths', () => {
      expect(joinPath('path', 'to', 'file')).toBe('path/to/file')
      expect(joinPath('/path/', '/to/', '/file')).toBe('/path/to/file')
    })
  })

  describe('isStyleFile', () => {
    it('should identify style files', () => {
      expect(isStyleFile('file.css')).toBe(true)
      expect(isStyleFile('file.scss')).toBe(true)
      expect(isStyleFile('file.sass')).toBe(true)
      expect(isStyleFile('file.less')).toBe(true)
      expect(isStyleFile('file.styl')).toBe(true)
      expect(isStyleFile('file.js')).toBe(false)
    })
  })

  describe('getStyleFileExtension', () => {
    it('should get style file extension', () => {
      expect(getStyleFileExtension('file.css')).toBe('.css')
      expect(getStyleFileExtension('file.scss')).toBe('.scss')
      expect(getStyleFileExtension('file.js')).toBe(null)
    })
  })

  describe('getParserType', () => {
    it('should get parser type', () => {
      expect(getParserType('file.css')).toBe('css')
      expect(getParserType('file.scss')).toBe('scss')
      expect(getParserType('file.sass')).toBe('scss')
      expect(getParserType('file.less')).toBe('less')
      expect(getParserType('file.styl')).toBe('stylus')
    })
  })

  describe('pathIncludes', () => {
    it('should check if path includes directory', () => {
      expect(pathIncludes('/src/components/Button.vue', '/src/components/')).toBe(true)
      expect(pathIncludes('/src/pages/Home.vue', '/src/components/')).toBe(false)
    })
  })

  describe('pathMatches', () => {
    it('should match string patterns', () => {
      expect(pathMatches('/src/pages/website/Home.vue', 'website')).toBe(true)
      expect(pathMatches('/src/pages/mobile/Home.vue', 'website')).toBe(false)
    })

    it('should match regex patterns', () => {
      const pattern = /\/src\/pages\/(.+)\//
      expect(pathMatches('/src/pages/website/Home.vue', pattern)).toBe(true)
      expect(pathMatches('/src/components/Button.vue', pattern)).toBe(false)
    })
  })

  describe('extractPageId', () => {
    it('should extract page ID from path', () => {
      expect(extractPageId('/src/pages/website/Home.vue')).toBe('website')
      expect(extractPageId('/src/pages/xh-h5/Home.vue')).toBe('xh-h5')
      expect(extractPageId('/src/components/Button.vue')).toBe(null)
    })

    it('should extract page ID from other patterns', () => {
      expect(extractPageId('/path/website/component.vue')).toBe('website')
      expect(extractPageId('/path/xh-h5/component.vue')).toBe('xh-h5')
    })
  })

  describe('isSharedComponent', () => {
    it('should identify shared components', () => {
      expect(isSharedComponent('/src/components/Button.vue')).toBe(true)
      expect(isSharedComponent('/src/assets/styles.css')).toBe(true)
      expect(isSharedComponent('/src/utils/helper.js')).toBe(true)
      expect(isSharedComponent('/src/directives/directive.js')).toBe(true)
      expect(isSharedComponent('/src/pages/Home.vue')).toBe(false)
    })
  })

  describe('isPageComponent', () => {
    it('should identify page components', () => {
      expect(isPageComponent('/src/pages/website/Home.vue')).toBe(true)
      expect(isPageComponent('/src/pages/xh-h5/Home.vue')).toBe(true)
      expect(isPageComponent('/src/components/Button.vue')).toBe(false)
    })
  })

  describe('isStyleFileByPath', () => {
    it('should identify style files by path', () => {
      expect(isStyleFileByPath('file.css')).toBe(true)
      expect(isStyleFileByPath('file.scss')).toBe(true)
      expect(isStyleFileByPath('file.js')).toBe(false)
    })
  })

  describe('extractImporterFromUrl', () => {
    it('should extract importer from URL', () => {
      const url = 'file.vue?vue&type=style&importer=/src/pages/website/Home.vue'
      expect(extractImporterFromUrl(url)).toBe('/src/pages/website/Home.vue')
    })

    it('should return null for URLs without importer', () => {
      const url = 'file.vue?vue&type=style'
      expect(extractImporterFromUrl(url)).toBe(null)
    })

    it('should return null for invalid URLs', () => {
      expect(extractImporterFromUrl('invalid-url')).toBe(null)
    })
  })

  describe('generateFileHash', () => {
    it('should generate consistent hash', () => {
      const content = 'test content'
      const hash1 = generateFileHash(content)
      const hash2 = generateFileHash(content)
      expect(hash1).toBe(hash2)
    })

    it('should generate different hashes for different content', () => {
      const hash1 = generateFileHash('content 1')
      const hash2 = generateFileHash('content 2')
      expect(hash1).not.toBe(hash2)
    })
  })

  describe('isAbsolutePath', () => {
    it('should identify absolute paths', () => {
      expect(isAbsolutePath('/absolute/path')).toBe(true)
      expect(isAbsolutePath('C:\\absolute\\path')).toBe(true)
      expect(isAbsolutePath('relative/path')).toBe(false)
    })
  })

  describe('toRelativePath', () => {
    it('should convert absolute to relative path', () => {
      const result = toRelativePath('/absolute/path', '/base')
      expect(result).toBe('/base/absolute/path')
    })

    it('should return relative paths as-is', () => {
      expect(toRelativePath('relative/path')).toBe('relative/path')
    })
  })

  describe('comparePaths', () => {
    it('should compare paths', () => {
      expect(comparePaths('a/path', 'b/path')).toBe(-1)
      expect(comparePaths('b/path', 'a/path')).toBe(1)
      expect(comparePaths('same/path', 'same/path')).toBe(0)
    })
  })

  describe('getPathDepth', () => {
    it('should calculate path depth', () => {
      expect(getPathDepth('file')).toBe(0)
      expect(getPathDepth('path/file')).toBe(1)
      expect(getPathDepth('path/to/file')).toBe(2)
    })
  })

  describe('getRelativeDepth', () => {
    it('should calculate relative depth', () => {
      expect(getRelativeDepth('/a/b/c', '/a/b/d')).toBe(0) // Same depth
      expect(getRelativeDepth('/a/b/c', '/a/b/c')).toBe(0) // Same path
      expect(getRelativeDepth('/a/b/c', '/a/d/e')).toBe(0) // Same depth, different path
      expect(getRelativeDepth('/a/b/c', '/a/b/c/d')).toBe(1) // Deeper
      expect(getRelativeDepth('/a/b/c/d', '/a/b/c')).toBe(-1) // Shallower
    })
  })
})
