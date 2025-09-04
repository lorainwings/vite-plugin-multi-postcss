export default {
  '**/*.{ts,tsx,js,jsx,mjs,cjs}': ['eslint --fix', 'prettier --write'],
  '**/*.{json,md,mdx,yml,yaml,css,scss,less}': ['prettier --write']
}
