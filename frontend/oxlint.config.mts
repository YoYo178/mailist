import { defineConfig } from 'oxlint';

export default defineConfig({
  ignorePatterns: ['.next/**', 'out/**', 'coverage/**', 'next-env.d.ts'],
  plugins: ['typescript', 'react', 'nextjs', 'jsx-a11y', 'import', 'unicorn', 'oxc'],
  categories: {
    correctness: 'error',
  },
  rules: {
    'eslint/no-unused-vars': ['error', { args: 'all', argsIgnorePattern: '^_' }],
    'eslint/no-debugger': 'error',
    'eslint/no-console': ['warn', { allow: ['warn', 'error'] }],
    'typescript/no-explicit-any': 'warn',
    'typescript/consistent-type-imports': 'error',
    'import/no-duplicates': 'error',

    'react/rules-of-hooks': 'error',
    'react/exhaustive-deps': 'warn',
    'react/jsx-key': 'error',
    'react/no-danger': 'warn',

    'nextjs/no-async-client-component': 'error',
    'nextjs/no-html-link-for-pages': 'error',
    'nextjs/no-sync-scripts': 'error',
    'nextjs/no-img-element': 'warn',

    'jsx-a11y/alt-text': 'error',
    'jsx-a11y/anchor-is-valid': 'warn',
    'jsx-a11y/click-events-have-key-events': 'warn',
    'jsx-a11y/no-static-element-interactions': 'warn',
  },
});
