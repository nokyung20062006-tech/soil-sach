import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist', '.wrangler', 'node_modules'] },
  js.configs.recommended,
  {
    files: ['src/**/*.{js,jsx}'],
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    plugins: {
      // ponytail: khai báo rule stub thay vì cài eslint-plugin-react-hooks chỉ cho directive sẵn có.
      'react-hooks': { rules: { 'exhaustive-deps': { meta: { type: 'suggestion', schema: [] }, create: () => ({}) } } },
    },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: globals.browser,
    },
    rules: {
      // ponytail: không cài thêm eslint-plugin-react, bỏ qua biến PascalCase dùng làm JSX tag.
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]', argsIgnorePattern: '^_' }],
      'no-useless-assignment': 'off',
    },
  },
  {
    files: ['worker/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.serviceworker,
    },
  },
  {
    files: ['shared/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
  },
  {
    files: ['scripts/**/*.{js,mjs}', 'test/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.node,
    },
  },
];
