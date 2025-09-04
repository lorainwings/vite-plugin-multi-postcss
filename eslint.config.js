import antfu from '@antfu/eslint-config'

export default antfu({
  typescript: true,
  vue: false,
  stylistic: true,
  ignores: ['dist', 'coverage', 'node_modules', '**/*.md', 'tsconfig.json'],
  rules: {
    'unused-imports/no-unused-vars': 'warn',
    'no-new-func': 'warn',
    'node/prefer-global/process': 'warn',
    'style/comma-dangle': 'off',
  },
})
